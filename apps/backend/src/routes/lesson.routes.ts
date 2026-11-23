import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { getLessonStreamUrl, addAttachment, deleteAttachment } from "../controllers/lesson.controller";
import { getLessonInteractions, addComment, deleteComment, toggleLike } from "../controllers/interaction.controller";
import { getQuizForStudent, getQuizForAdmin, saveQuiz, deleteQuiz, submitQuiz, getQuizSubmissions, gradeQuizSubmission } from "../controllers/quiz.controller";
import { enforceActiveSubscription, enforceTenantAccess, resolveTenant, requireRoles, requireStaffWithPermission } from "../middlewares/tenant.middleware";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";

import { requireVisibleLesson } from "../middlewares/lessonVisibility.middleware";

const router = Router();

router.use(resolveTenant);

router.get("/:lessonId/stream-url", optionalAuthenticateJWT, requireVisibleLesson, tenantRead(getLessonStreamUrl));

// Enforce strict authentication on remaining lesson interaction routes
router.use(authenticateJWT);
router.use(enforceTenantAccess);

// Lesson Interactions (Comments, Likes, Attachments)
router.get("/:lessonId/interactions", requireVisibleLesson, tenantRead(getLessonInteractions));
router.post("/:lessonId/comments", requireVisibleLesson, addComment);
router.delete("/comments/:commentId", deleteComment);
router.post("/:lessonId/like", requireVisibleLesson, toggleLike);

// Attachments
router.post("/:lessonId/attachments", requireStaffWithPermission("manage_courses"), addAttachment);
router.delete("/attachments/:attachmentId", requireStaffWithPermission("manage_courses"), deleteAttachment);

// Quizzes & MCQs (Submissions & Grading)
router.get("/quizzes/submissions", requireStaffWithPermission("manage_quizzes"), tenantRead(getQuizSubmissions));
router.patch("/quizzes/submissions/:submissionId/grade", requireStaffWithPermission("manage_quizzes"), gradeQuizSubmission);
router.get("/:lessonId/quiz", requireVisibleLesson, tenantRead(getQuizForStudent));
router.get("/:lessonId/quiz/admin", requireStaffWithPermission("manage_quizzes"), tenantRead(getQuizForAdmin));
router.post("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, saveQuiz);
router.delete("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, deleteQuiz);
router.post("/:lessonId/quiz/submit", requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), requireVisibleLesson, submitQuiz);

export default router;
