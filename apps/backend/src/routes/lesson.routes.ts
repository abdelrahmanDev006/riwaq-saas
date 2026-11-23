import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { getLessonStreamUrl, addAttachment, deleteAttachment } from "../controllers/lesson.controller";
import { getLessonInteractions, addComment, deleteComment, toggleLike } from "../controllers/interaction.controller";
import { getQuizForStudent, getQuizForAdmin, saveQuiz, deleteQuiz, submitQuiz, getQuizSubmissions, gradeQuizSubmission } from "../controllers/quiz.controller";
import { enforceActiveSubscription, enforceTenantAccess, resolveTenant, requireRoles, requireStaffWithPermission } from "../middlewares/tenant.middleware";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

router.use(resolveTenant);

router.get("/:lessonId/stream-url", optionalAuthenticateJWT, tenantRead(getLessonStreamUrl));

// Enforce strict authentication on remaining lesson interaction routes
router.use(authenticateJWT);
router.use(enforceTenantAccess);

// Lesson Interactions (Comments, Likes, Attachments)
router.get("/:lessonId/interactions", tenantRead(getLessonInteractions));
router.post("/:lessonId/comments", addComment);
router.delete("/comments/:commentId", deleteComment);
router.post("/:lessonId/like", toggleLike);

// Attachments
router.post("/:lessonId/attachments", requireStaffWithPermission("manage_courses"), enforceActiveSubscription, addAttachment);
router.delete("/attachments/:attachmentId", requireStaffWithPermission("manage_courses"), enforceActiveSubscription, deleteAttachment);

// Quizzes & MCQs (Submissions & Grading)
router.get("/quizzes/submissions", requireStaffWithPermission("manage_quizzes"), tenantRead(getQuizSubmissions));
router.patch("/quizzes/submissions/:submissionId/grade", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, gradeQuizSubmission);
router.get("/:lessonId/quiz", tenantRead(getQuizForStudent));
router.get("/:lessonId/quiz/admin", requireStaffWithPermission("manage_quizzes"), tenantRead(getQuizForAdmin));
router.post("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, saveQuiz);
router.delete("/:lessonId/quiz", requireStaffWithPermission("manage_quizzes"), enforceActiveSubscription, deleteQuiz);
router.post("/:lessonId/quiz/submit", requireRoles("STUDENT", "TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"), submitQuiz);

export default router;
