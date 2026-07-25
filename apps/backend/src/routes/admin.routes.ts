import { Router } from "express";
import { enforceSuperAdmin, getPlatformMetrics, getAllTenants, toggleTenantStatus } from "../controllers/admin.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// CRITICAL SECURITY: Globally lock these routes down to authenticated users with the SUPER_ADMIN role.
// We explicitly do NOT use resolveTenant here because these endpoints must operate cross-tenant for the SaaS owner.
router.use(authenticateJWT);
router.use(enforceSuperAdmin);

router.get("/metrics", getPlatformMetrics);
router.get("/tenants", getAllTenants);
router.post("/tenants/:id/toggle-status", toggleTenantStatus);

export default router;
