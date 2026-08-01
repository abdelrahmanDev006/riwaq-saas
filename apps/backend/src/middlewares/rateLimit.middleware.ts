import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { Request, Response } from "express";

const isTest = process.env.NODE_ENV === "test";

const isDev = process.env.NODE_ENV !== 'production';

const createRateLimiter = (windowMs: number, max: number, message: string) => {
  return rateLimit({
    windowMs,
    max: isDev ? max * 10 : max, // 10x more generous in dev
    standardHeaders: true,
    legacyHeaders: false,
    // NOTE: This uses the default MemoryStore. It is safe and correct for a
    // single-instance deployment. Before running multiple server instances
    // behind a load balancer, replace the store with rate-limit-redis (or
    // another shared store) so counters are shared across processes.
    //
    // In test mode, allow a per-test client ID header so integration tests do not
    // share rate-limit state across tests. This has no effect in production because
    // NODE_ENV is not "test".
    ...(isTest
      ? {
          keyGenerator: (req: Request) => {
            const ip = req.ip || "unknown";
            const ipKey = ipKeyGenerator(ip);
            const testClientId = req.headers["x-test-client-id"];
            if (typeof testClientId === "string" && testClientId) {
              return `${ipKey}:${testClientId}`;
            }
            return ipKey;
          },
        }
      : {}),
    handler: (_req: Request, res: Response) => {
      res.status(429).json({ error: message });
    },
  });
};

// Stricter limits for authentication endpoints
export const authRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  10, // 10 attempts per window
  "Too many authentication attempts. Please try again later."
);

// Refresh token rotation endpoint: moderate limit to prevent brute-force guessing
// while allowing legitimate clients to rotate during normal browsing.
export const refreshRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many token refresh attempts. Please try again later."
);

// General API rate limiter. Increased from 100 to 200 per 15 minutes to avoid
// throttling legitimate course-builder workflows (many small requests per page),
// while still providing a ceiling.
export const apiRateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  200,
  "Too many requests. Please slow down."
);

// Strict limit for high-impact administrative operations.
export const strictApiRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many administrative requests. Please try again later."
);

// Payment-related operations (approve/reject/settings). Money-sensitive.
export const paymentRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many payment operations. Please try again later."
);

// Student receipt submissions. Prevent spam/abuse of pending payment queue.
export const receiptSubmissionRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  10,
  "Too many receipt submissions. Please try again later."
);

// Course/lesson creation and mutation. Allows active editing but prevents abuse.
export const courseMutationRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  60,
  "Too many course changes. Please try again later."
);

// Student record mutations (suspend, update, delete).
export const studentMutationRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many student management requests. Please try again later."
);

// Upload rate limiter
export const uploadRateLimiter = createRateLimiter(
  60 * 60 * 1000, // 1 hour
  20, // 20 uploads per hour
  "Too many upload attempts. Please try again later."
);

// Public endpoints (tenant landing pages, public course previews).
export const publicRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  100,
  "Too many public requests. Please try again later."
);
