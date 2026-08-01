import { Router } from "express";
import { getCoupons, createCoupon, deleteCoupon, validateCoupon, toggleCouponStatus } from "../controllers/coupon.controller";
import { enforceTenantAccess, resolveTenant, requireRoles } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Public validation endpoint (open for student checkout)
router.post("/validate", resolveTenant, validateCoupon);

// Instructor Management routes (Protected)
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);
router.use(requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"));

router.get("/", getCoupons);
router.post("/", createCoupon);
router.patch("/:couponId/toggle", toggleCouponStatus);
router.delete("/:couponId", deleteCoupon);

export default router;
