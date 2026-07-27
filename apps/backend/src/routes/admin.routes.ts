import { Router } from "express";
import {
  loginSuperAdmin,
  logoutSuperAdmin,
  enforceSuperAdmin,
  getPlatformMetrics,
  getAllTenants,
  createTenantByAdmin,
  toggleTenantStatus,
  updateTenantPlan,
  deleteTenantByAdmin,
  impersonateTeacher,
  getAllPlatformPayments,
  updatePlatformPaymentStatus
} from "../controllers/admin.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Public Super Admin Login endpoint
router.post("/login", loginSuperAdmin);
router.post("/logout", logoutSuperAdmin);

// CRITICAL SECURITY: Globally lock downstream routes down to authenticated users with SUPER_ADMIN role.
router.use(authenticateJWT);
router.use(enforceSuperAdmin);

router.get("/metrics", getPlatformMetrics);
router.get("/tenants", getAllTenants);
router.post("/tenants", createTenantByAdmin);
router.post("/tenants/:id/toggle-status", toggleTenantStatus);
router.post("/tenants/:id/plan", updateTenantPlan);
router.post("/tenants/:id/impersonate", impersonateTeacher);
router.delete("/tenants/:id", deleteTenantByAdmin);

router.get("/payments", getAllPlatformPayments);
router.post("/payments/:id/status", updatePlatformPaymentStatus);

export default router;
