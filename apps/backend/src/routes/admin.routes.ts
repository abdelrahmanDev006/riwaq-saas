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
  verifySuperAdminPin,
  updateSuperAdminPin,
  getSuperAdminPinStatus,
} from "../controllers/admin.controller";
import { generateBackupCodesForSession, getTwoFactorStatus } from "../controllers/twoFactor.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { authRateLimiter, refreshRateLimiter, strictApiRateLimiter } from "../middlewares/rateLimit.middleware";

import { enforceAdminOperation } from "../utils/adminPolicy";
import { requireAdminStepUp } from "../utils/adminPasskeys";
import { listAdminTeam, inviteAdminMember, updateAdminMember, removeAdminMember, revokeAdminMemberSessions, listAdminAudit, previewAdminInvitation, adminInvitationOptions, acceptAdminInvitation } from "../controllers/adminTeam.controller";
import { adminSecurityRouter, adminPasskeyPublicRouter } from "./adminSecurity.routes";
const router = Router();
router.use("/passkeys", adminPasskeyPublicRouter);
router.post("/invitations/preview", authRateLimiter, previewAdminInvitation);
router.post("/invitations/options", authRateLimiter, adminInvitationOptions);
router.post("/invitations/accept", authRateLimiter, acceptAdminInvitation);

// Public Super Admin Login endpoints
router.post("/login", authRateLimiter, loginSuperAdmin);
router.post("/verify-pin", authRateLimiter, verifySuperAdminPin);
router.post("/refresh", refreshRateLimiter, refreshAdminAccessToken);

// NOTE: admin logout lives below the global super-admin middleware and is protected
// by strictApiRateLimiter; it does not share the login rate-limiter bucket.

// CRITICAL SECURITY: Globally lock downstream routes down to authenticated users with SUPER_ADMIN role.
router.use(authenticateJWT);
router.use(enforceSuperAdmin);
router.use(enforceAdminOperation);
router.use("/security", adminSecurityRouter);
router.get("/team", listAdminTeam);
router.post("/team/invitations", strictApiRateLimiter, requireAdminStepUp, inviteAdminMember);
router.patch("/team/:id", strictApiRateLimiter, requireAdminStepUp, updateAdminMember);
router.delete("/team/:id", strictApiRateLimiter, requireAdminStepUp, removeAdminMember);
router.post("/team/:id/revoke-sessions", strictApiRateLimiter, requireAdminStepUp, revokeAdminMemberSessions);
router.get("/audit", listAdminAudit);

router.post("/logout", logoutSuperAdmin);

router.get("/pin/status", getSuperAdminPinStatus);
router.put("/pin", strictApiRateLimiter, requireAdminStepUp, updateSuperAdminPin);

router.get("/2fa/status", getTwoFactorStatus);
router.post("/2fa/backup-codes", strictApiRateLimiter, generateBackupCodesForSession);

router.get("/metrics", getPlatformMetrics);
router.get("/reports", getPlatformReports);
router.get("/finance/summary", getFinanceSummary);
router.get("/tenants", getAllTenants);
router.get("/payments", getAllPlatformPayments);
router.get("/subscriptions", getPendingSubscriptions);
router.get("/settings", getPlatformSettings);
router.put("/settings", strictApiRateLimiter, requireAdminStepUp, updatePlatformSettings);
router.get("/profile", getSuperAdminProfile);
router.get("/me", getSuperAdminProfile);
router.put("/profile", strictApiRateLimiter, requireAdminStepUp, updateSuperAdminProfile);
router.put("/password", strictApiRateLimiter, requireAdminStepUp, updateSuperAdminPassword);

// Apply strict rate limiting to sensitive administrative mutations
router.post("/tenants", strictApiRateLimiter, requireAdminStepUp, createTenantByAdmin);
router.post("/tenants/:id/toggle-status", strictApiRateLimiter, requireAdminStepUp, toggleTenantStatus);
router.post("/tenants/:id/plan", strictApiRateLimiter, requireAdminStepUp, updateTenantPlan);
router.post("/tenants/:id/impersonate", strictApiRateLimiter, requireAdminStepUp, impersonateTeacher);
router.delete("/tenants/:id", strictApiRateLimiter, requireAdminStepUp, deleteTenantByAdmin);
router.post("/payments/:id/status", strictApiRateLimiter, requireAdminStepUp, updatePlatformPaymentStatus);

router.post("/subscriptions/:id/approve", strictApiRateLimiter, requireAdminStepUp, approveSubscriptionPayment);
router.post("/subscriptions/:id/reject", strictApiRateLimiter, requireAdminStepUp, rejectSubscriptionPayment);

export default router;
