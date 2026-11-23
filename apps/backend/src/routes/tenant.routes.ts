import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { getCourseProgressSummary } from "../controllers/courseProgressSummary.controller";
import { getTenantStats, getTenantSettings, updateTenantSettings, getTenantAnalytics, getCourseAnalytics } from "../controllers/tenant.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles, resolveTenant, enforceActiveSubscription, requireStaffWithPermission } from "../middlewares/tenant.middleware";
import { strictApiRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

// Analytics expose student PII (emails/phones) so they require the same
// `view_students` permission as the student directory.
router.get("/stats", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), tenantRead(getTenantStats));
router.get("/analytics", requireStaffWithPermission("view_students"), tenantRead(getTenantAnalytics));
router.get("/courses/:courseId/progress-summary", requireStaffWithPermission("view_students"), tenantRead(getCourseProgressSummary));
router.get("/courses/:courseId/analytics", requireStaffWithPermission("view_students"), tenantRead(getCourseAnalytics));
router.get("/settings", requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), tenantRead(getTenantSettings));
router.put("/settings", strictApiRateLimiter, requireRoles("TENANT_ADMIN", "SUPER_ADMIN"), enforceActiveSubscription, updateTenantSettings);

export default router;
