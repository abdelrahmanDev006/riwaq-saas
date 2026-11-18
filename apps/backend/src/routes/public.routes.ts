import { Router } from "express";
import {
  getPublicCourse,
  getPublicCourseReviews,
  getPublicTenant,
  getPublicSitemapData,
  getTopRatedTeachers,
} from "../controllers/public.controller";
import { publicRateLimiter } from "../middlewares/rateLimit.middleware";
import { optionalAuthenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

router.get("/top-teachers", publicRateLimiter, getTopRatedTeachers);
router.get("/sitemap-data", publicRateLimiter, getPublicSitemapData);
router.get("/tenants/:subdomain", publicRateLimiter, getPublicTenant);
router.get("/tenants/:subdomain/courses/:courseId", publicRateLimiter, optionalAuthenticateJWT, getPublicCourse);
router.get("/tenants/:subdomain/courses/:courseId/reviews", publicRateLimiter, optionalAuthenticateJWT, getPublicCourseReviews);

export default router;
