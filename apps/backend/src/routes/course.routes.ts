import { Router } from "express";
import { createCourse, getCourses, createModule, createLesson, updateCourse, deleteCourse, getCourseById, updateModule, updateLesson, checkEnrollmentStatus, submitCourseReview, getTenantReviews, getCourseReviews } from "../controllers/course.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();
const canManageCourses = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");

router.use(resolveTenant);

router.get("/reviews", authenticateJWT, enforceTenantAccess, canManageCourses, getTenantReviews);
router.get("/:courseId/reviews", getCourseReviews);
router.get("/:courseId/enrollment-status", authenticateJWT, enforceTenantAccess, checkEnrollmentStatus);

router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/", getCourses);
router.post("/", canManageCourses, createCourse);
router.post("/:courseId/reviews", requireRoles("STUDENT"), submitCourseReview);
router.get("/:courseId", getCourseById);
router.put("/:courseId", canManageCourses, updateCourse);
router.delete("/:courseId", canManageCourses, deleteCourse);

// Nested routes for Hierarchy
router.post("/:courseId/modules", canManageCourses, createModule);
router.put("/modules/:moduleId", canManageCourses, updateModule);
router.post("/modules/:moduleId/lessons", canManageCourses, createLesson);
router.put("/modules/lessons/:lessonId", canManageCourses, updateLesson);

export default router;
