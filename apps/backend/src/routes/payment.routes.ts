import { Router } from "express";
import {
  submitPaymentReceipt,
  approvePayment,
  getPendingPayments,
  rejectPayment,
  getTenantPaymentSettings,
  updateTenantPaymentSettings,
  requestRefund,
  approveRefund,
  initiatePaymobCheckout,
  handlePaymobWebhook,
  verifyPaymobPayment,
} from "../controllers/payment.controller";
import { resolveTenant, enforceTenantAccess, requireRoles, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { paymentRateLimiter, receiptSubmissionRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canManagePayments = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");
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
router.post("/receipts", receiptSubmissionRateLimiter, requireRoles("STUDENT"), submitPaymentReceipt);

// Paymob Student Online Checkout
router.post("/paymob/initiate", paymentRateLimiter, requireRoles("STUDENT"), initiatePaymobCheckout);
router.get("/paymob/verify/:receiptId", paymentRateLimiter, requireRoles("STUDENT"), verifyPaymobPayment);

router.post("/:id/approve", paymentRateLimiter, canManagePayments, enforceActiveSubscription, approvePayment);
router.post("/:id/reject", paymentRateLimiter, canManagePayments, enforceActiveSubscription, rejectPayment);
router.post("/:id/refund", paymentRateLimiter, requireRoles("STUDENT"), requestRefund);
router.post("/refunds/:id/approve", paymentRateLimiter, canManagePayments, enforceActiveSubscription, approveRefund);

export default router;
