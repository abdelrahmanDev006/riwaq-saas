import { Router } from "express";
import {
  generateUploadUrl,
  generateVideoUploadUrl,
  generateAttachmentUploadUrl,
  generateAvatarUploadUrl,
  generateThumbnailUploadUrl,
  handleLocalDirectUpload,
  initiateMultipartUpload,
  presignMultipartParts,
  completeMultipartUpload,
  abortMultipartUpload,
} from "../controllers/upload.controller";
import { enforceTenantAccess, requireRoles, resolveTenant, enforceActiveSubscription } from "../middlewares/tenant.middleware";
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
router.post("/presigned-video-url", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, generateVideoUploadUrl);
router.post("/presigned-attachment-url", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), enforceActiveSubscription, generateAttachmentUploadUrl);
router.post("/presigned-avatar-url", uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), generateAvatarUploadUrl);
router.post("/presigned-thumbnail-url", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), enforceActiveSubscription, generateThumbnailUploadUrl);

// S3 Multipart Upload endpoints for large videos
router.post("/multipart/initiate", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, initiateMultipartUpload);
router.post("/multipart/presign-parts", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, presignMultipartParts);
router.post("/multipart/complete", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, completeMultipartUpload);
router.post("/multipart/abort", uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, abortMultipartUpload);

export default router;
