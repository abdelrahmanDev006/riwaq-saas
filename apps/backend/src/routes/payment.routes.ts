import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router, type RequestHandler } from "express";
import {
  submitPaymentReceipt,
  approvePayment,
  getPendingPayments,
  rejectPayment,
  getTenantPaymentSettings,
  updateTenantPaymentSettings,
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

router.get("/settings", tenantRead(getTenantPaymentSettings));
router.put("/settings", paymentRateLimiter, canManagePaymentSettings, enforceActiveSubscription, updateTenantPaymentSettings);
router.get("/pending", paymentRateLimiter, canManagePayments, tenantRead(getPendingPayments));
router.post("/receipts", receiptSubmissionRateLimiter, requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR"), submitPaymentReceipt);

// Paymob Student Online Checkout
router.post("/paymob/initiate", paymentRateLimiter, requireRoles("STUDENT"), initiatePaymobCheckout);
router.get("/paymob/verify/:receiptId", paymentRateLimiter, requireRoles("STUDENT"), verifyPaymobPayment);

// Previously submitted payments must be resolvable even after the academy freezes.
router.post("/:id/approve", paymentRateLimiter, canManagePayments, approvePayment);
router.post("/:id/reject", paymentRateLimiter, canManagePayments, rejectPayment);
// Retire the old workflow without exposing or changing historical records.
const retiredRefundWorkflow: RequestHandler = (_req, res) => {
  res.status(410).json({
    code: "REFUND_WORKFLOW_RETIRED",
    error: "المسار ده اتقفل. لو عندك استفسار عن دفعة، تواصل مع الدعم.",
  });
};
router.get("/refunds", paymentRateLimiter, retiredRefundWorkflow);
router.post(["/:id/refund", "/refunds/:id/approve", "/refunds/:id/reject"], paymentRateLimiter, retiredRefundWorkflow);

export default router;
