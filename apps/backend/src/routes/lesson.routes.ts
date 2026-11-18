import { Router } from "express";
import { getLessonStreamUrl, addAttachment, deleteAttachment } from "../controllers/lesson.controller";
import { getLessonInteractions, addComment, deleteComment, toggleLike } from "../controllers/interaction.controller";
import { getQuizForStudent, getQuizForAdmin, saveQuiz, deleteQuiz, submitQuiz, getQuizSubmissions, gradeQuizSubmission } from "../controllers/quiz.controller";
import { enforceTenantAccess, resolveTenant, requireRoles, requireStaffWithPermission } from "../middlewares/tenant.middleware";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

router.use(resolveTenant);

router.get("/:lessonId/stream-url", optionalAuthenticateJWT, getLessonStreamUrl);

// Enforce strict authentication on remaining lesson interaction routes
router.use(authenticateJWT);
router.use(enforceTenantAccess);

// Lesson Interactions (Comments, Likes, Attachments)
router.get("/:lessonId/interactions", getLessonInteractions);
router.post("/:lessonId/comments", addComment);
router.delete("/comments/:commentId", deleteComment);
router.post("/:lessonId/like", toggleLike);

// Attachments
router.post("/:lessonId/attachments", requireStaffWithPermission("manage_courses"), addAttachment);
router.delete("/attachments/:attachmentId", requireStaffWithPermission("manage_courses"), deleteAttachment);

// Quizzes & MCQs (Submissions & Grading)
router.get("/quizzes/submissions", requireStaffWithPermission("manage_quizzes"), getQuizSubmissions);
router.patch("/quizzes/submissions/:submissionId/grade", requireStaffWithPermission("manage_quizzes"), gradeQuizSubmission);
router.get("/:lessonId/quiz", getQuizForStudent);
router.get("/:lessonId/quiz/admin", requireStaffWithPermission("manage_quizzes"), getQuizForAdmin);
router.post("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), saveQuiz);
router.delete("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), deleteQuiz);
router.post("/:lessonId/quiz/submit", requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), submitQuiz);

export default router;
