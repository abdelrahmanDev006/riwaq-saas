import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, getPagination, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";
import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { createNotification, notifyTenantStaff } from "../utils/notification";
import { isTenantObjectKey, isValidQuizImageUrl } from "../utils/storage";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";
import { hasLessonAccess } from "../utils/lessonAccess";
import { hasProtectedAccess, lockContentTenant, rightsConflict } from "../utils/courseRights";

import { presignStorageKey } from "../utils/presign";

async function withQuizImages<Q extends { questions: { imageUrl: string | null }[] }>(
  quiz: Q, tenantId: string, keepObjectKey: boolean
): Promise<Q> {
  const questions = await Promise.all(quiz.questions.map(async question => {
    const value = question.imageUrl;
    const preview = value && isTenantObjectKey(value, tenantId, "quizzes")
      ? await presignStorageKey(value, 900)
      : value;
    return keepObjectKey ? { ...question, imageReadUrl: preview } : { ...question, imageUrl: preview };
  }));
  return { ...quiz, questions };
}

const QUIZ_PLAN_GATE = "ميزة الاختبارات التفاعلية غير متاحة في باقتك الحالية. قم بالترقية إلى الباقة الاحترافية على الأقل لتفعيلها.";

// Bounds for user-generated quiz content. Without these a single request can
// persist and fan out megabytes of text to every student submission.
const QUIZ_LIMITS = {
  titleMax: 300,
  questionTextMax: 2000,
  optionTextMax: 1000,
  sampleAnswerMax: 5000,
  maxQuestions: 100,
  maxOptionsPerQuestion: 10,
  maxPointsPerQuestion: 1000,
} as const;

const QUESTION_TYPES = new Set(["MCQ", "TRUE_FALSE", "ESSAY"]);

const assertQuizAllowed = async (tenantId: string): Promise<boolean> => {
  return (await getTenantEntitlements(tenantId)).limits.allowQuizzes;
};

export const getQuizForStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    if (req.user?.role !== "STUDENT" && !(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    // Gate access exactly like submitQuiz: students may only open quizzes for
    // lessons of courses they are enrolled in (free-preview / free courses are
    // open). Staff can always preview.
    if (req.user?.role === "STUDENT") {
      const lessonAccess = await prisma.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        select: {
          isFreePreview: true,
          module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } },
        },
      });

      if (!lessonAccess || (lessonAccess.module?.course?.deletedAt && !(await hasLessonAccess(req.user.id, lessonId, tenantId)))) {
        res.status(404).json({ error: "Quiz not found." });
        return;
      }

      const courseId = lessonAccess.module?.courseId;
      const isCourseFree = Number(lessonAccess.module?.course?.price) === 0 && acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId));
      let hasActiveEnrollment = false;
      if (!lessonAccess.isFreePreview && !isCourseFree && courseId) {
        hasActiveEnrollment = await hasLessonAccess(req.user.id, lessonId, tenantId);
      }

      if (!lessonAccess.isFreePreview && !isCourseFree && !hasActiveEnrollment) {
        res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس لعرض الاختبار." });
        return;
      }
    }

    const isStaff =
      req.user?.role === "SUPER_ADMIN" ||
      req.user?.role === "TENANT_ADMIN" ||
      (req.user?.role === "INSTRUCTOR" && (req.user?.permissions || []).includes("manage_quizzes"));

    const quiz = await prisma.quiz.findFirst({
      where: { lessonId, tenantId, deletedAt: null },
      select: {
        id: true,
        title: true,
        passingScore: true,
        timeLimitMinutes: true,
        lessonId: true,
        tenantId: true,
        createdAt: true,
        updatedAt: true,
        questions: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            questionText: true,
            imageUrl: true,
            type: true,
            points: true,
            sampleAnswer: isStaff,
            options: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                optionText: true,
                questionId: true,
                isCorrect: isStaff,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    let lastResult = null;
    if (req.user?.id) {
      lastResult = await prisma.quizResult.findFirst({
        where: {
          quizId: quiz.id,
          studentId: req.user.id,
          tenantId,
        },
        orderBy: { createdAt: "desc" },
      });
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.json({ quiz: await withQuizImages(quiz, tenantId, false), lastResult });
  } catch (error) {
    next(error);
  }
};

export const getQuizForAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const quiz = await prisma.quiz.findFirst({
      where: { lessonId, tenantId, deletedAt: null },
      include: {
        questions: {
          orderBy: { createdAt: "asc" },
          include: {
            options: {
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    });

    res.setHeader("Cache-Control", "private, no-store");
    res.json({ quiz: quiz ? await withQuizImages(quiz, tenantId, true) : null });
  } catch (error) {
    next(error);
  }
};

export const saveQuiz = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const { title, passingScore, timeLimitMinutes, questions } = req.body;

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    if (!title || typeof title !== "string" || !title.trim()) {
      res.status(400).json({ error: "عنوان الاختبار مطلوب." });
      return;
    }
    if (title.trim().length > QUIZ_LIMITS.titleMax) {
      res.status(400).json({ error: `عنوان الاختبار يتجاوز الحد المسموح (${QUIZ_LIMITS.titleMax} حرف).` });
      return;
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: "يجب إضافة سؤال واحد على الأقل للاختبار." });
      return;
    }
    if (questions.length > QUIZ_LIMITS.maxQuestions) {
      res.status(400).json({ error: `عدد الأسئلة يتجاوز الحد المسموح (${QUIZ_LIMITS.maxQuestions} سؤال).` });
      return;
    }

    for (const q of questions) {
      if (!q.questionText || typeof q.questionText !== "string" || !q.questionText.trim()) {
        res.status(400).json({ error: "جميع الأسئلة يجب أن تحتوي على نص السؤال." });
        return;
      }
      if (q.questionText.trim().length > QUIZ_LIMITS.questionTextMax) {
        res.status(400).json({ error: `نص السؤال يتجاوز الحد المسموح (${QUIZ_LIMITS.questionTextMax} حرف).` });
        return;
      }
      if (q.type !== undefined && !QUESTION_TYPES.has(String(q.type))) {
        res.status(400).json({ error: "نوع سؤال غير صالح." });
        return;
      }
      if (
        q.sampleAnswer !== undefined &&
        q.sampleAnswer !== null &&
        typeof q.sampleAnswer === "string" &&
        q.sampleAnswer.length > QUIZ_LIMITS.sampleAnswerMax
      ) {
        res.status(400).json({ error: `الإجابة النموذجية تتجاوز الحد المسموح (${QUIZ_LIMITS.sampleAnswerMax} حرف).` });
        return;
      }
      if (q.options !== undefined && (!Array.isArray(q.options) || q.options.length > QUIZ_LIMITS.maxOptionsPerQuestion)) {
        res.status(400).json({ error: `عدد الخيارات يتجاوز الحد المسموح (${QUIZ_LIMITS.maxOptionsPerQuestion}).` });
        return;
      }
      if (q.type === "MCQ") {
        if (!Array.isArray(q.options) || q.options.length < 2) {
          res.status(400).json({ error: "أسئلة الاختيار من متعدد يجب أن تحتوي على خيارين على الأقل." });
          return;
        }
        const hasCorrect = q.options.some((opt: any) => opt.isCorrect);
        if (!hasCorrect) {
          res.status(400).json({ error: "يجب تحديد إجابة صحيحة واحدة على الأقل لكل سؤال MCQ." });
          return;
        }
      }
      if (q.type === "TRUE_FALSE") {
        if (!Array.isArray(q.options) || q.options.length < 2) {
          res.status(400).json({ error: "أسئلة صح وخطأ يجب أن تحتوي على خيارين." });
          return;
        }
        const hasCorrect = q.options.some((opt: any) => opt.isCorrect);
        if (!hasCorrect) {
          res.status(400).json({ error: "يجب تحديد الإجابة الصحيحة (صح أم خطأ) لكل سؤال." });
          return;
        }
      }
      for (const opt of q.options || []) {
        if (!opt?.optionText || typeof opt.optionText !== "string" || !opt.optionText.trim()) {
          res.status(400).json({ error: "جميع الخيارات يجب أن تحتوي على نص." });
          return;
        }
        if (opt.optionText.trim().length > QUIZ_LIMITS.optionTextMax) {
          res.status(400).json({ error: `نص الخيار يتجاوز الحد المسموح (${QUIZ_LIMITS.optionTextMax} حرف).` });
          return;
        }
      }
      if (q.imageUrl !== undefined && q.imageUrl !== null && q.imageUrl !== "") {
        if (typeof q.imageUrl !== "string" || !isValidQuizImageUrl(q.imageUrl, tenantId).valid) {
          res.status(400).json({ error: "صورة السؤال غير صالحة أو لا تنتمي لهذه الأكاديمية." });
          return;
        }
      }
    }

    const safePoints = (value: unknown): number =>
      Math.min(QUIZ_LIMITS.maxPointsPerQuestion, Math.max(1, Math.floor(Number(value)) || 1));
    const safeType = (value: unknown): "MCQ" | "TRUE_FALSE" | "ESSAY" =>
      QUESTION_TYPES.has(String(value)) ? (value as "MCQ" | "TRUE_FALSE" | "ESSAY") : "MCQ";
    const parsedPassingScore = Math.min(100, Math.max(1, Number(passingScore) || 70));
    const parsedTimeLimit = Math.max(0, Number(timeLimitMinutes) || 0);
    const quizContent = {
      questions: { orderBy: { createdAt: "asc" as const }, include: { options: { orderBy: { createdAt: "asc" as const } } } },
    };
    const quiz = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const lesson = await tx.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null, module: { deletedAt: null, course: { deletedAt: null } } },
        select: { module: { select: { courseId: true } } },
      });
      if (!lesson) throw new Error("QUIZ_LESSON_NOT_FOUND");

      let currentQuizId: string;
      const currentQuiz = await tx.quiz.findFirst({
        where: { lessonId, tenantId },
        include: quizContent,
      });
      if (currentQuiz && await hasProtectedAccess(tx, tenantId, lesson.module.courseId, [lessonId])) {
        const sameQuestions = questions.length === currentQuiz.questions.length &&
          currentQuiz.questions.every((existing, index) => {
            const incoming = questions[index];
            return incoming.id === existing.id &&
              incoming.questionText.trim() === existing.questionText &&
              (incoming.imageUrl?.trim() || null) === existing.imageUrl &&
              safeType(incoming.type) === existing.type &&
              safePoints(incoming.points) === existing.points &&
              (incoming.sampleAnswer?.trim() || null) === (existing.sampleAnswer || null) &&
              (incoming.options || []).length === existing.options.length &&
              existing.options.every((option, optionIndex) => {
                const candidate = incoming.options[optionIndex];
                return candidate.optionText.trim() === option.optionText && !!candidate.isCorrect === option.isCorrect;
              });
          });
        if (currentQuiz.deletedAt || currentQuiz.title !== title.trim() ||
            currentQuiz.passingScore !== parsedPassingScore || !sameQuestions) {
          rightsConflict(res);
          return null;
        }
        return tx.quiz.update({
          where: { id: currentQuiz.id },
          data: { timeLimitMinutes: parsedTimeLimit },
          include: quizContent,
        });
      }

      if (!currentQuiz) {
        const created = await tx.quiz.create({
          data: {
            lessonId,
            tenantId,
            title: title.trim(),
            passingScore: parsedPassingScore,
            timeLimitMinutes: parsedTimeLimit,
          }
        });
        currentQuizId = created.id;
      } else {
        const updated = await tx.quiz.update({
          where: { id: currentQuiz.id },
          data: {
            deletedAt: null, // revive a previously soft-deleted quiz
            title: title.trim(),
            passingScore: parsedPassingScore,
            timeLimitMinutes: parsedTimeLimit,
          }
        });
        currentQuizId = updated.id;
      }

      const incomingQuestionIds = questions.filter((q: any) => q.id).map((q: any) => q.id);
      
      // Delete questions that are no longer in the request
      await tx.quizQuestion.deleteMany({
        where: {
          quizId: currentQuizId,
          id: { notIn: incomingQuestionIds.length ? incomingQuestionIds : ['dummy'] }
        }
      });

      // Verify ownership of every client-supplied question id in ONE batched
      // query (fixes the former per-question N+1 inside the transaction).
      const ownedQuestionIds = new Set(
        (
          await tx.quizQuestion.findMany({
            where: { quizId: currentQuizId, id: { in: incomingQuestionIds } },
            select: { id: true },
          })
        ).map((row) => row.id)
      );

      const updatedQuestions = questions.filter((q) => q.id);
      const updatedQuestionIds = updatedQuestions.map((q) => q.id);

      for (const qId of updatedQuestionIds) {
        if (!ownedQuestionIds.has(qId)) {
          throw new Error("QUIZ_QUESTION_NOT_IN_QUIZ");
        }
      }

      // Batch delete all old options for updated questions in a single query
      if (updatedQuestionIds.length > 0) {
        await tx.quizOption.deleteMany({
          where: { questionId: { in: updatedQuestionIds } },
        });
      }

      const optionsToCreate: { questionId: string; optionText: string; isCorrect: boolean }[] = [];

      for (const q of questions) {
        const cleanImageUrl = q.imageUrl && typeof q.imageUrl === "string" && q.imageUrl.trim() ? q.imageUrl.trim() : null;

        if (q.id) {
          // Update existing question
          await tx.quizQuestion.update({
            where: { id: q.id },
            data: {
              questionText: q.questionText.trim(),
              imageUrl: cleanImageUrl,
              type: safeType(q.type),
              points: safePoints(q.points),
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
            },
          });

          if (q.options && q.options.length > 0) {
            for (const opt of q.options) {
              optionsToCreate.push({
                questionId: q.id,
                optionText: opt.optionText.trim(),
                isCorrect: !!opt.isCorrect,
              });
            }
          }
        } else {
          // Create new question
          await tx.quizQuestion.create({
            data: {
              quizId: currentQuizId,
              questionText: q.questionText.trim(),
              imageUrl: cleanImageUrl,
              type: safeType(q.type),
              points: safePoints(q.points),
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
              options: {
                create: (q.options || []).map((opt: any) => ({
                  optionText: opt.optionText.trim(),
                  isCorrect: !!opt.isCorrect,
                })),
              },
            },
          });
        }
      }

      // Batch insert all options for updated questions in one single call
      if (optionsToCreate.length > 0) {
        await tx.quizOption.createMany({ data: optionsToCreate });
      }

      return tx.quiz.findFirst({
        where: { id: currentQuizId, tenantId },
        include: {
          questions: {
            orderBy: { createdAt: "asc" },
            include: {
              options: {
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      });
    });

    if (res.headersSent) return;
    audit("QUIZ_SAVE", { req, actorId: req.user?.id, tenantId }, { lessonId, quizId: quiz!.id });

    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ message: "تم حفظ الاختبار بنجاح", quiz: await withQuizImages(quiz!, tenantId, true) });
  } catch (error: any) {
    if (error?.message === "QUIZ_LESSON_NOT_FOUND") {
      res.status(404).json({ error: "Lesson not found." });
      return;
    }
    if (error?.message === "QUIZ_QUESTION_NOT_IN_QUIZ") {
      res.status(400).json({ error: "توجد أسئلة لا تنتمي لهذا الاختبار. الرجاء تحديث الصفحة والمحاولة مرة أخرى." });
      return;
    }
    next(error);
  }
};

export const deleteQuiz = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const quiz = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const existing = await tx.quiz.findFirst({
        where: { lessonId, tenantId, deletedAt: null },
        include: { lesson: { select: { module: { select: { courseId: true } } } } },
      });
      if (!existing) return null;
      if (await hasProtectedAccess(tx, tenantId, existing.lesson.module.courseId, [lessonId])) {
        rightsConflict(res);
        return null;
      }
      // Soft delete preserves student grades.
      await tx.quiz.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
      return existing;
    });
    if (res.headersSent) return;
    if (!quiz) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    audit("QUIZ_DELETE", { req, actorId: req.user?.id, tenantId }, { lessonId, quizId: quiz.id });

    res.json({ message: "تم حذف الاختبار بنجاح" });
  } catch (error) {
    next(error);
  }
};

const normalizeText = (text: string): string => {
  if (!text) return "";
  return text
    .trim()
    .toLowerCase()
    // Remove Tashkeel (Arabic diacritics)
    .replace(/[\u064B-\u0652\u0670]/g, "")
    // Remove Tatweel
    .replace(/\u0640/g, "")
    // Normalize Alif variations
    .replace(/[أإآ]/g, "ا")
    // Normalize Taa Marbuta to Haa
    .replace(/ة/g, "ه")
    // Normalize Yaa
    .replace(/ى/g, "ي")
    // Normalize punctuation to spaces
    .replace(/[.,،!?:؟\-_()[\]{}""''`~\\/]/g, " ")
    // Normalize multiple spaces
    .replace(/\s+/g, " ")
    .trim();
};

export const submitQuiz = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;
    const { answers } = req.body;

    if (!lessonId || !tenantId || !userId) {
      res.status(400).json({ error: "Unauthorized or missing context." });
      return;
    }

    if (req.user?.role !== "STUDENT" && !(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const quiz = await prisma.quiz.findFirst({
      where: { lessonId, tenantId, deletedAt: null },
      include: {
        lesson: {
          select: { isFreePreview: true, module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } } },
        },
        questions: {
          include: { options: true },
        },
      },
    });

    if (
      !quiz ||
      (quiz.lesson?.module?.course?.deletedAt &&
        (req.user?.role !== "STUDENT" || !(await hasLessonAccess(userId, quiz.lessonId, tenantId))))
    ) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    // Students may only submit quizzes for lessons of courses they are
    // enrolled in (free-preview lessons and free courses are open to all students).
    if (req.user?.role === "STUDENT") {
      const isCourseFree = Number(quiz.lesson?.module?.course?.price) === 0 && acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId));
      const courseId = quiz.lesson?.module?.courseId ?? "";
      let isEnrolled = Boolean(quiz.lesson?.isFreePreview || isCourseFree);
      if (!isEnrolled && courseId) {
        isEnrolled = await hasLessonAccess(userId, quiz.lessonId, tenantId);
      }
      if (!isEnrolled) {
        res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس لتقديم الاختبار." });
        return;
      }
    }

    const isStaff = req.user?.role !== "STUDENT";

    // Enforce single attempt: students can only submit each quiz once
    if (!isStaff) {
      const existingSubmission = await prisma.quizResult.findFirst({
        where: {
          quizId: quiz.id,
          studentId: userId,
          tenantId,
        },
      });

      if (existingSubmission) {
        res.status(400).json({ error: "لقد قمت بتقديم هذا الاختبار مسبقاً، ولا يُسمح بإعادة المحاولة." });
        return;
      }
    }

    let totalPoints = 0;
    let earnedPoints = 0;
    let hasPendingEssay = false;

    for (const question of quiz.questions) {
      const qPoints = question.points || 1;
      totalPoints += qPoints;

      const studentAnswer = answers?.[question.id];

      if (question.type === "ESSAY") {
        if (typeof studentAnswer === "string" && studentAnswer.trim().length > 0) {
          if (question.sampleAnswer && question.sampleAnswer.trim().length > 0) {
            const normStudent = normalizeText(studentAnswer);
            const normSample = normalizeText(question.sampleAnswer);

            // Exact normalized match awards points; otherwise route to teacher for manual grading
            if (normStudent === normSample) {
              earnedPoints += qPoints;
            } else {
              hasPendingEssay = true;
            }
          } else {
            hasPendingEssay = true;
          }
        }
      } else {
        if (studentAnswer) {
          const selectedOption = question.options.find((opt) => opt.id === studentAnswer);
          if (selectedOption && selectedOption.isCorrect) {
            earnedPoints += qPoints;
          }
        }
      }
    }

    const scorePercentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = scorePercentage >= quiz.passingScore;

    // For staff (Teacher / Tenant Admin / Instructor), do NOT persist test submissions
    // to the database, ensuring zero pollution of student records, gradebooks, or metrics.
    const result = isStaff
      ? {
          id: `preview-${Date.now()}`,
          quizId: quiz.id,
          studentId: userId,
          tenantId,
          score: scorePercentage,
          passed,
          totalPoints,
          earnedPoints,
          answers: answers || {},
          needsGrading: hasPendingEssay,
          createdAt: new Date(),
        }
      : await prisma.quizResult.create({
          data: {
            quizId: quiz.id,
            studentId: userId,
            tenantId,
            score: scorePercentage,
            passed,
            totalPoints,
            earnedPoints,
            answers: answers || {},
            needsGrading: hasPendingEssay,
          },
        });

    if (!isStaff) {
      audit("QUIZ_SUBMIT", { req, actorId: userId, tenantId }, { quizId: quiz.id, scorePercentage, passed });

      (async () => {
        try {
          const courseId = quiz.lesson?.module?.courseId;
          const link = courseId ? `/courses/${courseId}` : undefined;
          await createNotification({
            userId,
            tenantId,
            type: "QUIZ_GRADED",
            title: passed ? "تهانينا! اجتزت الاختبار بنجاح" : "نتيجة الاختبار",
            message: `حصلت على ${scorePercentage}% في اختبار "${quiz.title || "الاختبار"}".`,
            link,
          });

          await notifyTenantStaff(tenantId, {
            type: "QUIZ_GRADED",
            title: "تسليم اختبار جديد",
            message: `قام طالب بتسليم اختبار "${quiz.title || "الاختبار"}" بنتيجة ${scorePercentage}%.`,
            link: "/dashboard/students",
          });
        } catch {}
      })().catch(() => {});
    }

    res.json({
      message: passed ? "تهانينا! لقد اجتزت الاختبار بنجاح 🎉" : "للأسف لم تتجاوز نسبة النجاح المطلوبة. حاول مرة أخرى 🔄",
      result,
    });
  } catch (error) {
    next(error);
  }
};

export const getQuizSubmissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(400).json({ error: "Tenant context missing." });
      return;
    }

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const { page, limit, offset } = getPagination(req, 20, 100);

    const [submissions, total] = await Promise.all([
      prisma.quizResult.findMany({
        where: { tenantId, student: { role: "STUDENT" } },
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true, email: true, phone: true },
          },
          quiz: {
            select: {
              id: true,
              title: true,
              passingScore: true,
              lesson: {
                select: { id: true, title: true, module: { select: { course: { select: { id: true, title: true } } } } },
              },
              questions: {
                include: { options: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.quizResult.count({ where: { tenantId, student: { role: "STUDENT" } } }),
    ]);

    res.json({ submissions, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const gradeQuizSubmission = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const submissionId = getParam(req, "submissionId");
    const tenantId = getTenantId(req);
    const { earnedPoints } = req.body;

    if (!submissionId || !tenantId) {
      res.status(400).json({ error: "Submission ID required." });
      return;
    }

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const existing = await prisma.quizResult.findFirst({
      where: { id: submissionId, tenantId },
      include: { quiz: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Submission not found." });
      return;
    }

    const newEarnedPoints = Math.max(0, Math.min(existing.totalPoints, Number(earnedPoints) || 0));
    const newScore = existing.totalPoints > 0 ? Math.round((newEarnedPoints / existing.totalPoints) * 100) : 0;
    const passed = newScore >= (existing.quiz?.passingScore || 70);

    const updated = await prisma.quizResult.update({
      where: { id: submissionId },
      data: {
        earnedPoints: newEarnedPoints,
        score: newScore,
        passed,
        needsGrading: false,
      },
    });

    res.json({ message: "تم تحديث درجة الإجابة بنجاح 🎉", result: updated });
  } catch (error) {
    next(error);
  }
};
