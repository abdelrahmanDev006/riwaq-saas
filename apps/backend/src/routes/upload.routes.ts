import { Router } from "express";
import { generateUploadUrl, generateVideoUploadUrl } from "../controllers/upload.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Secure all upload routes with Tenant isolation and Authentication
router.post("/presigned-url", resolveTenant, authenticateJWT, generateUploadUrl);
router.post("/presigned-video-url", resolveTenant, authenticateJWT, generateVideoUploadUrl);

export default router;
