import { Router } from "express";
import { markLessonComplete, updateLessonWatched, getLessonProgress, getStudentDashboard } from "../controllers/progress.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, resolveTenant, requireRoles } from "../middlewares/tenant.middleware";

import { requireVisibleLesson } from '../middlewares/lessonVisibility.middleware';

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.post("/lessons/:lessonId/complete", requireRoles("STUDENT"), requireVisibleLesson, markLessonComplete);
router.post("/lessons/:lessonId/watch", requireRoles("STUDENT"), requireVisibleLesson, updateLessonWatched);
router.get("/courses/:courseId", getLessonProgress);
router.get("/dashboard", requireRoles("STUDENT"), getStudentDashboard);

export default router;