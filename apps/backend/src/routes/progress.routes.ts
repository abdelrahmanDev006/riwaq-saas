import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { markLessonComplete, updateLessonWatched, getLessonProgress, getStudentDashboard } from "../controllers/progress.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, resolveTenant, requireRoles } from "../middlewares/tenant.middleware";

import { requireVisibleLesson } from "../middlewares/lessonVisibility.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.post("/lessons/:lessonId/complete", requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), requireVisibleLesson, markLessonComplete);
router.post("/lessons/:lessonId/watch", requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), requireVisibleLesson, updateLessonWatched);
router.get("/courses/:courseId", tenantRead(getLessonProgress));
router.get("/dashboard", requireRoles("STUDENT"), tenantRead(getStudentDashboard));

export default router;