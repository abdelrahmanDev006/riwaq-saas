import { Router } from "express";
import {
  submitPaymentReceipt,
  approvePayment,
  getPendingPayments,
  rejectPayment,
  getTenantPaymentSettings,
  updateTenantPaymentSettings,
  requestRefund,
  getRefunds,
  approveRefund,
  rejectRefund,
  initiatePaymobCheckout,
  handlePaymobWebhook,
  verifyPaymobPayment,
} from "../controllers/payment.controller";
import { resolveTenant, enforceTenantAccess, requireRoles, requireStaffWithPermission, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { paymentRateLimiter, receiptSubmissionRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canManagePayments = requireStaffWithPermission("manage_payments");
const canManagePaymentSettings = requireRoles("TENANT_ADMIN", "SUPER_ADMIN");

// 1. Paymob Webhook (Public route, protected by HMAC signature verification)
router.post("/paymob/webhook", paymentRateLimiter, handlePaymobWebhook);

// 2. Protected Routes (require Tenant Resolution & JWT Auth)
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/settings", getTenantPaymentSettings);
router.put("/settings", paymentRateLimiter, canManagePaymentSettings, enforceActiveSubscription, updateTenantPaymentSettings);
router.get("/pending", paymentRateLimiter, canManagePayments, getPendingPayments);
router.post("/receipts", receiptSubmissionRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR"), submitPaymentReceipt);

// Paymob Student Online Checkout
router.post("/paymob/initiate", paymentRateLimiter, requireRoles("STUDENT"), initiatePaymobCheckout);
router.get("/paymob/verify/:receiptId", paymentRateLimiter, requireRoles("STUDENT"), verifyPaymobPayment);

// Previously submitted payments must be resolvable even after the academy freezes.
router.post("/:id/approve", paymentRateLimiter, canManagePayments, approvePayment);
router.post("/:id/reject", paymentRateLimiter, canManagePayments, rejectPayment);
router.get("/refunds", paymentRateLimiter, (req, res, next) => {
  if (req.user?.role === "STUDENT") next();
  else canManagePayments(req, res, next);
}, getRefunds);
router.post("/:id/refund", paymentRateLimiter, requireRoles("STUDENT"), requestRefund);
router.post("/refunds/:id/approve", paymentRateLimiter, canManagePayments, approveRefund);
router.post("/refunds/:id/reject", paymentRateLimiter, canManagePayments, rejectRefund);

export default router;
