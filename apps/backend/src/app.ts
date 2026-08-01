import express from "express";
import cors, { CorsOptions } from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import { authenticateJWT } from "./middlewares/auth.middleware";
import { enforceTenantAccess, resolveTenant } from "./middlewares/tenant.middleware";
import { apiRateLimiter, authRateLimiter } from "./middlewares/rateLimit.middleware";
import { startRefreshTokenCleanup } from "./utils/authTokens";
import { prisma } from "@riwaq/database";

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

export const app = express();

// Trust the reverse proxy (Nginx/Caddy) in production so that req.ip reflects
// the real client IP for rate limiting and audit logging.
if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const isAllowedRootDomainOrigin = (origin: string): boolean => {
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== "http:" && protocol !== "https:") return false;

    // In local development, allow localhost and any *.localhost subdomain
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return true;
    }

    const rootDomain = env.ROOT_DOMAIN;
    if (!rootDomain) return false;
    const cleanDomain = rootDomain.split(":")[0];
    return hostname === cleanDomain || hostname.endsWith(`.${cleanDomain}`);
  } catch {
    return false;
  }
};

const corsOrigin: CorsOptions["origin"] = (origin, callback) => {
  if (!origin || env.CORS_ORIGIN === true) {
    callback(null, true);
    return;
  }

  if (Array.isArray(env.CORS_ORIGIN) && (env.CORS_ORIGIN.includes(origin) || isAllowedRootDomainOrigin(origin))) {
    callback(null, true);
    return;
  }

  callback(new Error("Origin not allowed by CORS"));
};

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(apiRateLimiter);

import path from "path";

app.get("/health", (_req, res) => {
  res.json({ status: "OK", timestamp: new Date() });
});

// Serve local uploads statically for development fallback
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// API Routes
app.use("/api/uploads", uploadRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/lessons", lessonRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/tenant", tenantRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/coupons", couponRoutes);

app.get("/api/tenant-info", resolveTenant, authenticateJWT, enforceTenantAccess, (req, res) => {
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
  const server = app.listen(env.PORT, () => {
    console.log(`Enterprise Backend securely running on port ${env.PORT}`);
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`Received ${signal}. Starting graceful shutdown...`);

    server.close(async (err) => {
      if (err) {
        console.error("Error closing HTTP server:", err);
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
    }, GRACEFUL_SHUTDOWN_TIMEOUT_MS);
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));

  return server;
};
