import { Router } from "express";
import { getTenantStats, getTenantSettings, updateTenantSettings, getTenantAnalytics } from "../controllers/tenant.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { strictApiRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/stats", strictApiRateLimiter, requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), getTenantStats);
router.get("/analytics", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), getTenantAnalytics);
router.get("/settings", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), getTenantSettings);
router.put("/settings", requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), updateTenantSettings);

export default router;
