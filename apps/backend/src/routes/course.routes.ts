import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import {
  createCourse, archiveCourse, restoreCourse,
  getCourses,
  createModule,
  createLesson,
  updateCourse,
  deleteCourse,
  getCourseById,
  updateModule,
  deleteModule,
  updateLesson,
  deleteLesson,
  checkEnrollmentStatus,
  submitCourseReview,
  getTenantReviews,
  getCourseReviews,
} from "../controllers/course.controller";
import { enforceTenantAccess, requireRoles, requireStaffWithPermission, resolveTenant, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { courseMutationRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canManageCourses = requireStaffWithPermission("manage_courses");

router.use(resolveTenant);

router.get("/reviews", authenticateJWT, enforceTenantAccess, canManageCourses, tenantRead(getTenantReviews));
router.get("/:courseId/reviews", authenticateJWT, enforceTenantAccess, tenantRead(getCourseReviews));
router.get("/:courseId/enrollment-status", authenticateJWT, enforceTenantAccess, checkEnrollmentStatus);
router.post("/:courseId/free-enrollment", authenticateJWT, enforceTenantAccess, checkEnrollmentStatus);

router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/", tenantRead(getCourses));
router.post("/", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, createCourse);
router.post("/:courseId/reviews", requireRoles("STUDENT"), submitCourseReview);
router.get("/:courseId", tenantRead(getCourseById));
router.put("/:courseId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, updateCourse);
router.delete("/:courseId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, deleteCourse);

router.post('/:courseId/archive',courseMutationRateLimiter,canManageCourses,enforceActiveSubscription,archiveCourse);
router.post('/:courseId/restore',courseMutationRateLimiter,canManageCourses,enforceActiveSubscription,restoreCourse);

// Nested routes for Hierarchy
router.post("/:courseId/modules", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, createModule);
router.put("/modules/:moduleId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, updateModule);
router.delete("/modules/:moduleId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, deleteModule);
router.post("/modules/:moduleId/lessons", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, createLesson);
router.put("/modules/lessons/:lessonId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, updateLesson);
router.delete("/modules/lessons/:lessonId", courseMutationRateLimiter, canManageCourses, enforceActiveSubscription, deleteLesson);

export default router;
