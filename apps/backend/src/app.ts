import express from "express";
import cors, { CorsOptions } from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import { requestId } from "./middlewares/requestId.middleware";
import { authenticateJWT } from "./middlewares/auth.middleware";
import { enforceTenantAccess, resolveTenant } from "./middlewares/tenant.middleware";
import { apiRateLimiter, authRateLimiter } from "./middlewares/rateLimit.middleware";
import { csrfProtection } from "./middlewares/csrf.middleware";
import { startRefreshTokenCleanup } from "./utils/authTokens";
import { isAdminPortalOrigin, purgeLegacyAuthCookies } from "./utils/authCookies";
import { initSentry } from "./utils/sentry";
import { prisma } from "@riwaq/database";
import { initCronJobs } from "./cron";
import { isDevMockStorage } from "./utils/storage";
import { isAllowedRootDomainOrigin } from "./utils/origin";
import path from "path";

import { adminUsageRoutes, usageWebhookRoutes } from "./routes/usage.routes";
import uploadRoutes from "./routes/upload.routes";
import courseRoutes from "./routes/course.routes";
import paymentRoutes from "./routes/payment.routes";
import lessonRoutes from "./routes/lesson.routes";
import adminRoutes from "./routes/admin.routes";
import studentRoutes from "./routes/student.routes";
import authRoutes from "./routes/auth.routes";
import tenantRoutes from "./routes/tenant.routes";
import publicRoutes from "./routes/public.routes";
import subscriptionRoutes from "./routes/subscription.routes";
import couponRoutes from "./routes/coupon.routes";
import progressRoutes from "./routes/progress.routes";
import supportRoutes from "./routes/support.routes";
import instructorRoutes from "./routes/instructor.routes";
import notificationRoutes from "./routes/notification.routes";

export const app = express();

initSentry();

// Trust the reverse proxy (Nginx/Caddy) whenever we are not explicitly running
// in development/test, so req.ip reflects the real client IP for rate limiting
// and audit logging. A production box with NODE_ENV unset is covered too.
if (!env.IS_EXPLICIT_DEV_OR_TEST) {
  app.set("trust proxy", 1);
}

const corsOrigin: CorsOptions["origin"] = (origin, callback) => {
  if (!origin || env.CORS_ORIGIN === true) {
    callback(null, true);
    return;
  }

  if (Array.isArray(env.CORS_ORIGIN) && (env.CORS_ORIGIN.includes(origin) || isAllowedRootDomainOrigin(origin))) {
    callback(null, true);
    return;
  }

  callback(Object.assign(new Error("Origin not allowed by CORS"), { status: 403 }));
};

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          ...(env.NODE_ENV !== "production" ? ["'unsafe-inline'", "'unsafe-eval'"] : []),
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https://*"],
        connectSrc: ["'self'", "https://*"],
        fontSrc: ["'self'", "https://*"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'", "https://*"],
        frameSrc: ["'self'", "https://*"],
      },
    },
  })
);
app.use(cors({ origin: corsOrigin, credentials: true, exposedHeaders: ["x-csrf-token"] }));
app.use(compression());
app.use(cookieParser());
app.use(csrfProtection);
// One-release purge of legacy domain-wide auth cookies from pre-upgrade
// deployments (they can shadow the new host-only cookies). Only active while
// COOKIE_DOMAIN is unset — if an operator explicitly configures a shared cookie
// domain, those cookies are intentional and must never be purged here.
if (!env.IS_EXPLICIT_DEV_OR_TEST && !env.COOKIE_DOMAIN) {
  app.use((req, res, next) => {
    if (
      req.path.startsWith("/api/v1/auth") ||
      req.path.startsWith("/api/v1/admin") ||
      req.path.startsWith("/api/v1/tenant-info")
    ) {
      purgeLegacyAuthCookies(res);
    }
    next();
  });
}
// Authenticated provider ingress has its own small parser and safe error handling.
app.use("/api/v1/usage", usageWebhookRoutes);
app.use(express.json({ limit: "1mb" }));
app.use(requestId);
app.use("/api/v1/admin", (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !isAdminPortalOrigin(origin)) {
    res.status(403).json({ error: "Use the administration portal for this request." });
    return;
  }
  next();
});
// Invitation capabilities are secrets even though their API uses a URL parameter.
morgan.token("url", (req) => ((req as express.Request).originalUrl || req.url || "").replace(/(\/api\/v1\/admin\/invitations\/)[^/?]+/gi, "$1[REDACTED]"));
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(apiRateLimiter);

app.get("/health", async (_req, res) => {
  const timestamp = new Date();
  let dbHealthy = false;
  let redisHealthy = false;

  // Check database connectivity
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbHealthy = true;
  } catch {
    dbHealthy = false;
  }

  // Check Redis connectivity (non-critical — platform works without it)
  try {
    const { pingRedis } = await import("./config/redis");
    redisHealthy = await pingRedis();
  } catch {
    redisHealthy = false;
  }

  const status = !dbHealthy ? "unhealthy" : !redisHealthy ? "degraded" : "healthy";
  const httpStatus = !dbHealthy ? 503 : 200;

  res.status(httpStatus).json({
    status,
    timestamp,
    // Only safe build metadata is public; arbitrary environment values are rejected.
    release: {
      commit: /^[a-f0-9]{40}$/.test(process.env.RIWAQ_BUILD_COMMIT || "") ? process.env.RIWAQ_BUILD_COMMIT : "unknown",
      build: /^[A-Za-z0-9._-]{1,64}$/.test(process.env.RIWAQ_BUILD_ID || "") ? process.env.RIWAQ_BUILD_ID : "unknown",
    },
    services: {
      database: dbHealthy ? "up" : "down",
      redis: redisHealthy ? "up" : "down",
    },
  });
});

// Serve local uploads statically for development fallback only. In any other
// environment (including a production box with NODE_ENV unset) the directory
// must not be exposed — isDevMockStorage is fail-closed.
if (isDevMockStorage) {
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
}

// API Routes v1
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/lessons", lessonRoutes);
app.use("/api/v1/admin", adminUsageRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/students", studentRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tenant", tenantRoutes);
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/subscription", subscriptionRoutes);
app.use("/api/v1/coupons", couponRoutes);
app.use("/api/v1/progress", progressRoutes);
app.use("/api/v1/support", supportRoutes);
app.use("/api/v1/tenant/instructors", instructorRoutes);
app.use("/api/v1/notifications", notificationRoutes);

app.get("/api/v1/tenant-info", resolveTenant, authenticateJWT, enforceTenantAccess, (req, res) => {
  res.json({
    message: "Tenant data isolated and secure",
    tenant: req.tenant,
    user: req.user,
  });
});

app.use(errorHandler);

const GRACEFUL_SHUTDOWN_TIMEOUT_MS = 10_000;

export const startServer = (): import("http").Server => {
  startRefreshTokenCleanup();
  initCronJobs();
  const server = app.listen(env.PORT, () => {
    console.log(`Enterprise Backend securely running on port ${env.PORT}`);
  });

  // Keep connections alive long enough for Nginx upstream keep-alive and never
  // let headers time out before the keep-alive timeout (Node's default 60s
  // headersTimeout can otherwise kill requests seconds after a longer
  // keepAliveTimeout is set).
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const gracefulShutdown = async (signal: string) => {
    console.log(`Received ${signal}. Starting graceful shutdown...`);

    server.close(async (err) => {
      if (err) {
        console.error("Error closing HTTP server:", err);
      }
      try {
        const { disconnectRedis } = await import("./config/redis");
        await disconnectRedis();
      } catch (redisError) {
        console.error("Error disconnecting from Redis:", redisError);
      }
      try {
        await prisma.$disconnect();
        console.log("Database disconnected. Exiting gracefully.");
      } catch (disconnectError) {
        console.error("Error disconnecting from database:", disconnectError);
      }
      process.exit(err ? 1 : 0);
    });

    // Force shutdown if graceful shutdown takes too long.
    setTimeout(() => {
      console.error(`Graceful shutdown timed out after ${GRACEFUL_SHUTDOWN_TIMEOUT_MS}ms. Forcing exit.`);
      process.exit(1);
    }, GRACEFUL_SHUTDOWN_TIMEOUT_MS).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));

  return server;
};
