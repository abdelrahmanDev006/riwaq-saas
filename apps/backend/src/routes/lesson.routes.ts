import { Router } from "express";
import { getLessonStreamUrl, addAttachment, deleteAttachment } from "../controllers/lesson.controller";
import { getLessonInteractions, addComment, deleteComment, toggleLike } from "../controllers/interaction.controller";
import { getQuizForStudent, getQuizForAdmin, saveQuiz, deleteQuiz, submitQuiz, getQuizSubmissions, gradeQuizSubmission } from "../controllers/quiz.controller";
import { enforceTenantAccess, resolveTenant, requireRoles } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Enforce strict multi-tenancy and authentication globally on these routes
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/:lessonId/stream-url", getLessonStreamUrl);

// Lesson Interactions (Comments, Likes, Attachments)
router.get("/:lessonId/interactions", getLessonInteractions);
router.post("/:lessonId/comments", addComment);
router.delete("/comments/:commentId", deleteComment);
router.post("/:lessonId/like", toggleLike);

// Attachments
router.post("/:lessonId/attachments", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), addAttachment);
router.delete("/attachments/:attachmentId", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), deleteAttachment);

// Quizzes & MCQs (Submissions & Grading)
router.get("/quizzes/submissions", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), getQuizSubmissions);
router.patch("/quizzes/submissions/:submissionId/grade", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), gradeQuizSubmission);
router.get("/:lessonId/quiz", getQuizForStudent);
router.get("/:lessonId/quiz/admin", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), getQuizForAdmin);
router.post("/:lessonId/quiz", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), saveQuiz);
router.delete("/:lessonId/quiz", requireRoles("TENANT_ADMIN", "SUPER_ADMIN", "INSTRUCTOR"), deleteQuiz);
router.post("/:lessonId/quiz/submit", submitQuiz);

export default router;
