import { Router } from "express";
import {
  loginSuperAdmin,
  logoutSuperAdmin,
  refreshAdminAccessToken,
  enforceSuperAdmin,
  getPlatformMetrics,
  getPlatformReports,
  getAllTenants,
  createTenantByAdmin,
  toggleTenantStatus,
  updateTenantPlan,
  deleteTenantByAdmin,
  impersonateTeacher,
  getAllPlatformPayments,
  updatePlatformPaymentStatus,
  getFinanceSummary,
  getPendingSubscriptions,
  approveSubscriptionPayment,
  rejectSubscriptionPayment,
  getPlatformSettings,
  updatePlatformSettings,
  getSuperAdminProfile,
  updateSuperAdminProfile,
  updateSuperAdminPassword,
} from "../controllers/admin.controller";
import {
  disableTwoFactor,
  enableTwoFactor,
  getTwoFactorStatus,
  regenerateBackupCodes,
  setupTwoFactor,
} from "../controllers/twoFactor.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { authRateLimiter, refreshRateLimiter, strictApiRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Public Super Admin Login endpoint
router.post("/login", authRateLimiter, loginSuperAdmin);
router.post("/refresh", refreshRateLimiter, refreshAdminAccessToken);

// NOTE: admin logout lives below the global super-admin middleware and is protected
// by strictApiRateLimiter; it does not share the login rate-limiter bucket.

// CRITICAL SECURITY: Globally lock downstream routes down to authenticated users with SUPER_ADMIN role.
router.use(authenticateJWT);
router.use(enforceSuperAdmin);

router.post("/logout", logoutSuperAdmin);

router.get("/2fa/status", getTwoFactorStatus);
router.post("/2fa/setup", strictApiRateLimiter, setupTwoFactor);
router.post("/2fa/enable", strictApiRateLimiter, enableTwoFactor);
router.post("/2fa/disable", strictApiRateLimiter, disableTwoFactor);
router.post("/2fa/backup-codes", strictApiRateLimiter, regenerateBackupCodes);

router.get("/metrics", getPlatformMetrics);
router.get("/reports", getPlatformReports);
router.get("/finance/summary", getFinanceSummary);
router.get("/tenants", getAllTenants);
router.get("/payments", getAllPlatformPayments);
router.get("/subscriptions", getPendingSubscriptions);
router.get("/settings", getPlatformSettings);
router.put("/settings", strictApiRateLimiter, updatePlatformSettings);
router.get("/profile", getSuperAdminProfile);
router.put("/profile", strictApiRateLimiter, updateSuperAdminProfile);
router.put("/password", strictApiRateLimiter, updateSuperAdminPassword);

// Apply strict rate limiting to sensitive administrative mutations
router.post("/tenants", strictApiRateLimiter, createTenantByAdmin);
router.post("/tenants/:id/toggle-status", strictApiRateLimiter, toggleTenantStatus);
router.post("/tenants/:id/plan", strictApiRateLimiter, updateTenantPlan);
router.post("/tenants/:id/impersonate", strictApiRateLimiter, impersonateTeacher);
router.delete("/tenants/:id", strictApiRateLimiter, deleteTenantByAdmin);
router.post("/payments/:id/status", strictApiRateLimiter, updatePlatformPaymentStatus);

router.post("/subscriptions/:id/approve", strictApiRateLimiter, approveSubscriptionPayment);
router.post("/subscriptions/:id/reject", strictApiRateLimiter, rejectSubscriptionPayment);

export default router;
