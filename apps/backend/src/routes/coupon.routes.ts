import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { getCoupons, getCouponUsages, createCoupon, deleteCoupon, validateCoupon, toggleCouponStatus } from "../controllers/coupon.controller";
import { enforceTenantAccess, resolveTenant, requireRoles, requireStaffWithPermission, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { couponValidateRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

// Public validation endpoint (open for student checkout, rate limited to prevent enumeration)
router.post("/validate", resolveTenant, couponValidateRateLimiter, validateCoupon);

// Instructor Management routes (Protected)
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);
router.use(requireStaffWithPermission("manage_coupons"));

router.get("/", tenantRead(getCoupons));
router.get("/:couponId/usages", tenantRead(getCouponUsages));
router.post("/", enforceActiveSubscription, createCoupon);
router.patch("/:couponId/toggle", enforceActiveSubscription, toggleCouponStatus);
router.delete("/:couponId", enforceActiveSubscription, deleteCoupon);

export default router;
