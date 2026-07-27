import { Router } from "express";
import { generateUploadUrl, generateVideoUploadUrl } from "../controllers/upload.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Secure all upload routes with Tenant isolation and Authentication
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.post("/presigned-url", requireRoles("STUDENT"), generateUploadUrl);
router.post("/presigned-video-url", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), generateVideoUploadUrl);

export default router;
