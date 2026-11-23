import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import {
  getSubscription,
  getPlatformPaymentSettings,
  submitSubscriptionPayment,
  getSubscriptionPayments
} from "../controllers/subscription.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles } from "../middlewares/tenant.middleware";
import { paymentRateLimiter, receiptSubmissionRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const requiresTenantAdmin = requireRoles("TENANT_ADMIN");

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);
router.use(requiresTenantAdmin);

router.get("/", getSubscription);
router.get("/platform-settings", getPlatformPaymentSettings);
router.post("/payment", receiptSubmissionRateLimiter, submitSubscriptionPayment);
router.get("/payments", paymentRateLimiter, tenantRead(getSubscriptionPayments));

export default router;
