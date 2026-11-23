import { Router, Request, Response, NextFunction } from "express";
import {
  generateUploadUrl,
  generateVideoUploadUrl,
  generateAttachmentUploadUrl,
  generateAvatarUploadUrl,
  generateThumbnailUploadUrl,
  generateQuizImageUploadUrl,
  handleLocalDirectUpload,
  initiateMultipartUpload,
  presignMultipartParts,
  completeMultipartUpload,
  abortMultipartUpload,
} from "../controllers/upload.controller";
import { enforceTenantAccess, requireRoles, requireStaffWithPermission, resolveTenant, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { uploadRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Local direct upload endpoint (mock S3, frontend does not send auth headers)
router.put("/local-direct-upload", handleLocalDirectUpload);
router.post("/local-direct-upload", handleLocalDirectUpload);

// All other upload operations require an authenticated user
router.use(authenticateJWT);

const requireTenantContext = [resolveTenant, enforceTenantAccess];

// Optional tenant context: resolves tenant if subdomain header is present (for multi-tenant isolation),
// but allows global SUPER_ADMIN requests from the admin panel when subdomain header is absent.
const optionalTenantContext = (req: Request, res: Response, next: NextFunction) => {
  if (req.headers["x-tenant-subdomain"]) {
    return resolveTenant(req, res, (err) => {
      if (err) return next(err);
      enforceTenantAccess(req, res, next);
    });
  }
  if (req.user?.role === "SUPER_ADMIN") {
    return next();
  }
  // For non-superadmin without subdomain, enforce tenant
  return resolveTenant(req, res, (err) => {
    if (err) return next(err);
    enforceTenantAccess(req, res, next);
  });
};

router.post("/presigned-url", ...requireTenantContext, uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN"), generateUploadUrl);
router.post("/receipt", ...requireTenantContext, uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN"), generateUploadUrl);
router.post("/presigned-video-url", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, generateVideoUploadUrl);
router.post("/presigned-attachment-url", optionalTenantContext, uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), (req, res, next) => {
  if (typeof req.body.lessonId === "string" && req.body.lessonId.trim()) {
    return enforceActiveSubscription(req, res, next);
  }
  next(); // Support attachments remain available during freeze.
}, generateAttachmentUploadUrl);
router.post("/presigned-avatar-url", optionalTenantContext, uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), generateAvatarUploadUrl);
router.post("/avatar", optionalTenantContext, uploadRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), generateAvatarUploadUrl);
router.post("/presigned-thumbnail-url", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), enforceActiveSubscription, generateThumbnailUploadUrl);
router.post("/presigned-quiz-image-url", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), enforceActiveSubscription, generateQuizImageUploadUrl);

// S3 Multipart Upload endpoints for large videos
router.post("/multipart/initiate", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, initiateMultipartUpload);
router.post("/multipart/presign-parts", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, presignMultipartParts);
router.post("/multipart/complete", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, completeMultipartUpload);
router.post("/multipart/abort", ...requireTenantContext, uploadRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, abortMultipartUpload);

export default router;
