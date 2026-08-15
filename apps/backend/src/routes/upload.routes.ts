import { Router } from "express";
import { generateUploadUrl, generateVideoUploadUrl, generateAttachmentUploadUrl, generateAvatarUploadUrl, handleLocalDirectUpload } from "../controllers/upload.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { uploadRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Local direct upload endpoint (mock S3, frontend does not send auth headers)
router.put("/local-direct-upload", handleLocalDirectUpload);
router.post("/local-direct-upload", handleLocalDirectUpload);

// Secure all other upload routes with Tenant isolation and Authentication
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.post("/presigned-url", uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN"), generateUploadUrl);
router.post("/presigned-video-url", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), generateVideoUploadUrl);
router.post("/presigned-attachment-url", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), generateAttachmentUploadUrl);
router.post("/presigned-avatar-url", uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), generateAvatarUploadUrl);

export default router;
