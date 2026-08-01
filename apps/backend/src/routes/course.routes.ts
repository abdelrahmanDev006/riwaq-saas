import { Router } from "express";
import { createCourse, getCourses, createModule, createLesson, updateCourse, deleteCourse, getCourseById, updateModule, updateLesson, checkEnrollmentStatus, submitCourseReview, getTenantReviews, getCourseReviews } from "../controllers/course.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { courseMutationRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canManageCourses = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");

router.use(resolveTenant);

router.get("/reviews", authenticateJWT, enforceTenantAccess, canManageCourses, getTenantReviews);
router.get("/:courseId/reviews", authenticateJWT, enforceTenantAccess, getCourseReviews);
router.get("/:courseId/enrollment-status", authenticateJWT, enforceTenantAccess, checkEnrollmentStatus);

router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/", getCourses);
router.post("/", courseMutationRateLimiter, canManageCourses, createCourse);
router.post("/:courseId/reviews", requireRoles("STUDENT"), submitCourseReview);
router.get("/:courseId", getCourseById);
router.put("/:courseId", courseMutationRateLimiter, canManageCourses, updateCourse);
router.delete("/:courseId", courseMutationRateLimiter, canManageCourses, deleteCourse);

// Nested routes for Hierarchy
router.post("/:courseId/modules", courseMutationRateLimiter, canManageCourses, createModule);
router.put("/modules/:moduleId", courseMutationRateLimiter, canManageCourses, updateModule);
router.post("/modules/:moduleId/lessons", courseMutationRateLimiter, canManageCourses, createLesson);
router.put("/modules/lessons/:lessonId", courseMutationRateLimiter, canManageCourses, updateLesson);

export default router;
