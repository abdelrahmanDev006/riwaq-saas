import express from "express";
import cors, { CorsOptions } from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import { authenticateJWT } from "./middlewares/auth.middleware";
import { enforceTenantAccess, resolveTenant } from "./middlewares/tenant.middleware";

import uploadRoutes from "./routes/upload.routes";
import courseRoutes from "./routes/course.routes";
import paymentRoutes from "./routes/payment.routes";
import lessonRoutes from "./routes/lesson.routes";
import adminRoutes from "./routes/admin.routes";
import studentRoutes from "./routes/student.routes";
import authRoutes from "./routes/auth.routes";
import tenantRoutes from "./routes/tenant.routes";
import publicRoutes from "./routes/public.routes";

const app = express();

const isAllowedRootDomainOrigin = (origin: string): boolean => {
  if (!env.ROOT_DOMAIN) return false;

  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== "http:" && protocol !== "https:") return false;
    return hostname === env.ROOT_DOMAIN || hostname.endsWith(`.${env.ROOT_DOMAIN}`);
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

app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(morgan("dev"));

app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date() });
});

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

app.get("/api/tenant-info", resolveTenant, authenticateJWT, enforceTenantAccess, (req, res) => {
  res.json({
    message: "Tenant data isolated and secure",
    tenant: req.tenant,
    user: req.user,
  });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`Enterprise Backend securely running on port ${env.PORT}`);
});
