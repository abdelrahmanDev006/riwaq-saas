import { Router } from "express";
import {
  submitPaymentReceipt,
  approvePayment,
  getPendingPayments,
  rejectPayment,
  getTenantPaymentSettings,
  updateTenantPaymentSettings,
  requestRefund,
  approveRefund
} from "../controllers/payment.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles } from "../middlewares/tenant.middleware";
import { paymentRateLimiter, receiptSubmissionRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canManagePayments = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");
const canManagePaymentSettings = requireRoles("TENANT_ADMIN", "SUPER_ADMIN");

// Apply Multi-Tenancy and Authentication middlewares globally for payments
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/settings", getTenantPaymentSettings);
router.put("/settings", paymentRateLimiter, canManagePaymentSettings, updateTenantPaymentSettings);
router.get("/pending", paymentRateLimiter, canManagePayments, getPendingPayments);
router.post("/receipts", receiptSubmissionRateLimiter, requireRoles("STUDENT"), submitPaymentReceipt);
router.post("/:id/approve", paymentRateLimiter, canManagePayments, approvePayment);
router.post("/:id/reject", paymentRateLimiter, canManagePayments, rejectPayment);
router.post("/:id/refund", paymentRateLimiter, requireRoles("STUDENT"), requestRefund);
router.post("/refunds/:id/approve", paymentRateLimiter, canManagePayments, approveRefund);

export default router;
