import { Router } from "express";
import { getTenantStats } from "../controllers/tenant.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/stats", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), getTenantStats);

export default router;
