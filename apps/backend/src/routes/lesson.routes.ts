import { Router } from "express";
import { getLessonStreamUrl, addAttachment, deleteAttachment } from "../controllers/lesson.controller";
import { getLessonInteractions, addComment, deleteComment, toggleLike } from "../controllers/interaction.controller";
import { getQuizForStudent, getQuizForAdmin, updateQuizTimeLimit, saveQuiz, deleteQuiz, submitQuiz, getQuizSubmissions, gradeQuizSubmission } from "../controllers/quiz.controller";
import { enforceTenantAccess, resolveTenant, requireRoles, requireStaffWithPermission, enforceActiveSubscription, enforceActiveStaffSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";

import { requireVisibleLesson } from '../middlewares/lessonVisibility.middleware';

const router = Router();

router.use(resolveTenant);

router.get("/:lessonId/stream-url", optionalAuthenticateJWT, requireVisibleLesson, getLessonStreamUrl);

// Enforce strict authentication on remaining lesson interaction routes
router.use(authenticateJWT);
router.use(enforceTenantAccess);

// Lesson Interactions (Comments, Likes, Attachments)
router.get("/:lessonId/interactions", requireVisibleLesson, getLessonInteractions);
router.post("/:lessonId/comments", requireVisibleLesson, enforceActiveStaffSubscription, addComment);
router.delete("/comments/:commentId", enforceActiveStaffSubscription, deleteComment);
router.post("/:lessonId/like", requireVisibleLesson, enforceActiveStaffSubscription, toggleLike);

// Attachments
router.post("/:lessonId/attachments", requireStaffWithPermission("manage_courses"), enforceActiveSubscription, addAttachment);
router.delete("/attachments/:attachmentId", requireStaffWithPermission("manage_courses"), enforceActiveSubscription, deleteAttachment);

// Quizzes & MCQs (Submissions & Grading)
router.get("/quizzes/submissions", requireStaffWithPermission("manage_quizzes"), getQuizSubmissions);
router.patch("/quizzes/submissions/:submissionId/grade", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, gradeQuizSubmission);
router.get("/:lessonId/quiz", requireVisibleLesson, getQuizForStudent);
router.get("/:lessonId/quiz/admin", requireStaffWithPermission("manage_quizzes"), getQuizForAdmin);
router.patch("/:lessonId/quiz/time-limit", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, updateQuizTimeLimit);
router.post("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, saveQuiz);
router.delete("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, deleteQuiz);
router.post("/:lessonId/quiz/submit", requireRoles("STUDENT"), requireVisibleLesson, submitQuiz);

export default router;
