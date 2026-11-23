import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { Request, Response, NextFunction } from "express";
import RedisStore from "rate-limit-redis";
import Redis from "ioredis";
import { createHash } from "node:crypto";
import { prisma } from "@riwaq/database";
import { normalizeTenantSubdomain } from "./tenant.middleware";
import { getRefreshToken, getRequestToken } from "../utils/authCookies";
import { verifiedSSRVisitorIP } from "../utils/ssrProxy";
import { parseRefreshToken, verifyRequestAccessToken } from "../utils/authTokens";
import { normalizeEmail } from "../utils/request";

const isTest = process.env.NODE_ENV === "test";
const isDev = process.env.NODE_ENV === 'development';
const isProduction = process.env.NODE_ENV === 'production';

let redisClient: Redis | null = null;

const getRedisClient = (): Redis | null => {
  if (redisClient) return redisClient;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  try {
    redisClient = new Redis(url || "redis://localhost:6379", {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) return null; // stop retrying after 3 attempts
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });
    return redisClient;
  } catch {
    return null;
  }
};

const buildRedisStore = () => {
  if (isTest) return undefined;
  const client = getRedisClient();
  if (!client) return undefined;
  return new RedisStore({
    // @ts-expect-error - Known issue with rate-limit-redis types and ioredis
    sendCommand: (...args: string[]) => client.call(...args),
  });
};

const getStoreForLimiter = (name: string) => {
  if (isTest) return undefined;
  try {
    const store = buildRedisStore();
    if (store) {
      store.prefix = `rl:${name}:`;
    }
    return store;
  } catch {
    return undefined;
  }
};

/**
 * Resolve the authenticated user for a request WITHOUT trusting the IP.
 *
 * Order:
 *  1. Access token (cookie or bearer) — verified cryptographically, no DB hit.
 *  2. Refresh cookie (used when the access cookie expired) — maps the token's
 *     jti to its owner with a single indexed lookup.
 *
 * Keying limits by userId instead of IP means a classroom full of students
 * behind one NAT IP no longer shares a single budget (and one student can no
 * longer exhaust the budget for everyone else).
 */
const getUserIdFromRequest = async (req: Request): Promise<string | null> => {
  try {
    const token = getRequestToken(req);
    if (token) {
      const payload = verifyRequestAccessToken(req);
      if (payload) return payload.id;
    }

    const refreshToken = getRefreshToken(req);
    if (refreshToken) {
      const parts = parseRefreshToken(refreshToken);
      if (parts) {
        const row = await prisma.refreshToken.findUnique({
          where: { jti: parts.jti },
          select: { userId: true },
        });
        return row?.userId ?? null;
      }
    }

    return null;
  } catch {
    return null;
  }
};

type CreateRateLimiterOptions = {
  /** Raised ceiling applied when the request carries a valid authenticated identity. */
  authenticatedMax?: number;
  /** Fail closed (reject with 500) instead of silently disabling when the store errors. */
  failClosed?: boolean;
  skipSuccessfulRequests?: boolean;
  /**
   * "identity" keys the bucket by user id when the request carries a valid
   * token. "ip" always keys by IP — required for credential endpoints so an
   * attacker cannot attach any valid token (e.g. their own) to escape the IP
   * bucket.
   */
  keyBy?: "identity" | "ip" | ((req: Request) => string);
  allowPublicSSR?: boolean;
};

const createRateLimiter = (
  windowMs: number,
  max: number,
  message: string,
  requestPropertyName?: string,
  options: CreateRateLimiterOptions = {},
) => {
  const storeName = requestPropertyName || 'default';
  const { authenticatedMax, failClosed, keyBy = "identity", allowPublicSSR = false } = options;

  return rateLimit({
    requestPropertyName: storeName,
    windowMs,
    max: async (req: Request) => {
      if (isDev) return Math.max(max, authenticatedMax ?? 0) * 10;
      if (keyBy === "identity" && authenticatedMax && (await getUserIdFromRequest(req))) return authenticatedMax;
      return max;
    },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStoreForLimiter(storeName),
    passOnStoreError: failClosed !== true,
    skipSuccessfulRequests: options.skipSuccessfulRequests,
    keyGenerator: async (req: Request) => {
      if (typeof keyBy === "function") return keyBy(req);
      // Only honour x-test-client-id in the test environment to avoid
      // attackers bypassing rate limits in production by rotating headers.
      const testKey = (): string | null => {
        if (!isTest) return null;
        const testClientId = req.headers["x-test-client-id"];
        return typeof testClientId === "string" && testClientId ? testClientId : null;
      };

      const ipKey = ipKeyGenerator(req.ip || "unknown");

      if (keyBy === "ip") {
        const testClientId = testKey();
        return testClientId ? `${ipKey}:${testClientId}` : ipKey;
      }

      const userId = await getUserIdFromRequest(req);
      if (userId) return `u:${userId}`;

      const visitorIP = allowPublicSSR ? verifiedSSRVisitorIP(req) : null;
      if (visitorIP) return ipKeyGenerator(visitorIP);
      const testClientId = testKey();
      return testClientId ? `${ipKey}:${testClientId}` : ipKey;
    },
    handler: (_req: Request, res: Response) => {
      res.status(429).json({ error: message });
    },
  });
};

// Registration rate limiter: higher threshold (50 attempts per 15m window per IP)
// to support multiple student signups from shared networks (carrier CGNAT, campus Wi-Fi)
// while keeping brute-force abuse under control.
export const registerRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  50, // 50 attempts per window
  "لقد تجاوزت عدد محاولات التسجيل المسموح بها مؤقتاً. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.",
  "registerRateLimit",
  { failClosed: true, keyBy: "ip" },
);

// Stricter limits for authentication endpoints. Fail closed if the store is
// unavailable so an outage can never silently disable brute-force protection.
export const authRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  10, // 10 attempts per window
  "لقد تجاوزت عدد محاولات تسجيل الدخول المسموح بها. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
  "authRateLimit",
  { failClosed: true, keyBy: "ip" },
);

// Academy portals share public networks. Bound their total credential work per
// IP, and independently limit attempts against one normalized academy login.
const academyLoginIpRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  75,
  "محاولات الدخول من شبكتك كتير مؤقتًا. جرّب مرة تانية بعد شوية.",
  "academyLoginIp",
  { failClosed: true, keyBy: "ip" },
);

const academyLoginAccountRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  10,
  "محاولات الدخول للحساب ده كتير مؤقتًا. جرّب مرة تانية بعد شوية.",
  "academyLoginAccount",
  {
    failClosed: true,
    skipSuccessfulRequests: true,
    keyBy: (req) => createHash("sha256").update(JSON.stringify([
      normalizeTenantSubdomain(req.headers["x-tenant-subdomain"]),
      normalizeEmail(req.body?.email),
    ])).digest("hex"),
  },
);

export const passwordLoginRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  if (!normalizeTenantSubdomain(req.headers["x-tenant-subdomain"])) {
    return authRateLimiter(req, res, next);
  }

  return academyLoginIpRateLimiter(req, res, (error) => {
    if (error) return next(error);
    if (!normalizeEmail(req.body?.email)) return next();
    return academyLoginAccountRateLimiter(req, res, next);
  });
};

// Login-code resends: tightly limited per IP on top of the 60s per-account cooldown.
export const loginOtpSendRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  10,
  "لقد تجاوزت عدد طلبات إعادة إرسال الرمز. يرجى الانتظار قليلاً ثم المحاولة مجدداً.",
  "loginOtpSendRateLimit",
  { failClosed: true, keyBy: "ip" },
);

// Second-factor verification: credential-bearing, so key by IP and fail closed.
export const twoFactorRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  20,
  "لقد تجاوزت عدد محاولات التحقق. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
  "twoFactorRateLimit",
  { failClosed: true, keyBy: "ip" },
);

// OAuth and token handoff limiter: higher threshold to allow normal login/navigation flows
export const oauthRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  100,
  "لقد تجاوزت عدد محاولات تسجيل الدخول. يرجى الانتظار قليلاً ثم المحاولة مجدداً.",
  "oauthRateLimit",
  { keyBy: "ip" },
);

// Refresh token rotation endpoint: moderate limit to prevent brute-force guessing
// while allowing legitimate clients to rotate during normal browsing. Keyed per
// user, so a synchronized classroom-wide token-expiry wave stays under budget.
export const refreshRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many token refresh attempts. Please try again later.",
  "refreshRateLimit",
  { failClosed: true },
);

// General API rate limiter. Authenticated users get a much higher per-user
// ceiling (a student browsing a course builder legitimately makes many small
// requests), while anonymous traffic keeps the stricter per-IP ceiling.
export const apiRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  200,
  "Too many requests. Please slow down.",
  "apiRateLimit",
  { authenticatedMax: 1000, allowPublicSSR: true },
);

// Strict limit for high-impact administrative operations.
export const strictApiRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many administrative requests. Please try again later.",
  "strictApiRateLimit",
);

// Payment-related operations (approve/reject/settings). Money-sensitive.
export const paymentRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many payment operations. Please try again later.",
  "paymentRateLimit",
);

// Student receipt submissions. Prevent spam/abuse of pending payment queue.
export const receiptSubmissionRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  10,
  "Too many receipt submissions. Please try again later.",
  "receiptRateLimit",
);

// Course/lesson creation and mutation. Allows active editing but prevents abuse.
export const courseMutationRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  60,
  "Too many course changes. Please try again later.",
  "courseMutationRateLimit",
);

// Student record mutations (suspend, update, delete).
export const studentMutationRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many student management requests. Please try again later.",
  "studentMutationRateLimit",
);

// Upload rate limiter
export const uploadRateLimiter = createRateLimiter(
  60 * 60 * 1000, // 1 hour
  20, // 20 uploads per hour
  "Too many upload attempts. Please try again later.",
  "uploadRateLimit",
);

// Public endpoints (tenant landing pages, public course previews).
export const publicRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  100,
  "Too many public requests. Please try again later.",
  "publicRateLimit",
  { authenticatedMax: 1000, allowPublicSSR: true },
);

// Public coupon validation: prevents brute-force guessing of coupon codes.
export const couponValidateRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many coupon validation attempts. Please try again later.",
  "couponValidateRateLimit",
  { keyBy: "ip" },
);

// SEC-03: Strict limit for academy/tenant creation to prevent mass spam signups.
export const tenantCreationRateLimiter = createRateLimiter(
  60 * 60 * 1000, // 1 hour
  10, // 10 academies per hour per IP
  "لقد تجاوزت الحد المسموح به لإنشاء الأكاديميات في الساعة. يرجى المحاولة لاحقاً.",
  "tenantCreationRateLimit",
  { failClosed: true, keyBy: "ip" },
);

// Conditional middleware: only applies tenantCreationRateLimiter when creating a new academy.
// When a student is registering on an academy subdomain (x-tenant-subdomain header present),
// academy creation rate limiting is bypassed.
export const conditionalTenantCreationRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  const tenantSubdomain = req.headers["x-tenant-subdomain"];
  if (tenantSubdomain) {
    return next();
  }
  return tenantCreationRateLimiter(req, res, next);
};

// SEC-05: Strict limit for email verification OTP to prevent brute-force
// guessing the 6-digit code (1M possibilities).
export const otpVerificationRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  10, // 10 attempts per window
  "لقد تجاوزت عدد محاولات إدخال رمز التحقق. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
  "otpVerificationRateLimit",
  { failClosed: true, keyBy: "ip" },
);

if (isProduction && !process.env.REDIS_URL) {
  console.warn(
    "[RateLimit] REDIS_URL is not set. Rate limits fall back to a per-process in-memory store — " +
      "this is only safe on a single-instance deployment. Configure Redis for multi-instance setups."
  );
}
