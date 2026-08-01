import { Router } from "express";
import { getPublicCourse, getPublicTenant } from "../controllers/public.controller";
import { publicRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.get("/tenants/:subdomain", publicRateLimiter, getPublicTenant);
router.get("/tenants/:subdomain/courses/:courseId", publicRateLimiter, getPublicCourse);

export default router;
