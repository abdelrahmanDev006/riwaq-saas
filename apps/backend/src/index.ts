import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import { authenticateJWT } from "./middlewares/auth.middleware";
import { resolveTenant } from "./middlewares/tenant.middleware";

import uploadRoutes from "./routes/upload.routes";
import courseRoutes from "./routes/course.routes";
import paymentRoutes from "./routes/payment.routes";
import lessonRoutes from "./routes/lesson.routes";
import adminRoutes from "./routes/admin.routes";
import studentRoutes from "./routes/student.routes";
import authRoutes from "./routes/auth.routes";

const app = express();

app.use(helmet());
app.use(cors());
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

app.get("/api/tenant-info", resolveTenant, authenticateJWT, (req, res) => {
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
