import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, getPagination, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";
import { getPlanLimits } from "../config/plans";

const QUIZ_PLAN_GATE = "ميزة الاختبارات التفاعلية غير متاحة في باقتك الحالية. قم بالترقية إلى الباقة الاحترافية على الأقل لتفعيلها.";

const assertQuizAllowed = async (tenantId: string): Promise<boolean> => {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } });
  return !!tenant && getPlanLimits(tenant.plan).allowQuizzes;
};

export const getQuizForStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
      where: { lessonId, tenantId },
      include: {
        questions: {
          include: {
            options: {
              select: {
                id: true,
                optionText: true,
                questionId: true,
                createdAt: true,
                updatedAt: true,
              }
            },
          },
        },
      },
    });

    let lastResult = null;
    if (req.user?.id && quiz) {
      lastResult = await prisma.quizResult.findFirst({
        where: {
          quizId: quiz.id,
          studentId: req.user.id,
          tenantId,
        },
        orderBy: { createdAt: "desc" },
      });
    }

    res.json({ quiz, lastResult });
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
      where: { lessonId, tenantId },
      include: {
        questions: {
          include: {
            options: true,
          },
        },
      },
    });

    res.json({ quiz });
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

    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: "يجب إضافة سؤال واحد على الأقل للاختبار." });
      return;
    }

    for (const q of questions) {
      if (!q.questionText || typeof q.questionText !== "string" || !q.questionText.trim()) {
        res.status(400).json({ error: "جميع الأسئلة يجب أن تحتوي على نص السؤال." });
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
    }

    const quiz = await prisma.$transaction(async (tx) => {
      let currentQuizId: string;
      const currentQuiz = await tx.quiz.findFirst({ 
        where: { lessonId, tenantId },
        include: { questions: true }
      });

      const parsedTimeLimit = Math.max(0, Number(timeLimitMinutes) || 0);

      if (!currentQuiz) {
        const created = await tx.quiz.create({
          data: {
            lessonId,
            tenantId,
            title: title.trim(),
            passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
            timeLimitMinutes: parsedTimeLimit,
          }
        });
        currentQuizId = created.id;
      } else {
        const updated = await tx.quiz.update({
          where: { id: currentQuiz.id },
          data: {
            title: title.trim(),
            passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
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

      for (const q of questions) {
        if (q.id) {
          if (!ownedQuestionIds.has(q.id)) {
            throw new Error("QUIZ_QUESTION_NOT_IN_QUIZ");
          }
          // Update existing question
          await tx.quizQuestion.update({
            where: { id: q.id },
            data: {
              questionText: q.questionText.trim(),
              type: (q.type as any) || "MCQ",
              points: Number(q.points) || 1,
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
            }
          });
          
          // For options, we do the delete/create approach to keep it simple, 
          // or we can just delete all options for this question and recreate them since options don't have historical results tied to their IDs directly.
          await tx.quizOption.deleteMany({ where: { questionId: q.id } });
          if (q.options && q.options.length > 0) {
            await tx.quizOption.createMany({
              data: q.options.map((opt: any) => ({
                questionId: q.id,
                optionText: opt.optionText.trim(),
                isCorrect: !!opt.isCorrect
              }))
            });
          }
        } else {
          // Create new question
          await tx.quizQuestion.create({
            data: {
              quizId: currentQuizId,
              questionText: q.questionText.trim(),
              type: (q.type as any) || "MCQ",
              points: Number(q.points) || 1,
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
              options: {
                create: (q.options || []).map((opt: any) => ({
                  optionText: opt.optionText.trim(),
                  isCorrect: !!opt.isCorrect
                }))
              }
            }
          });
        }
      }

      return tx.quiz.findFirst({
        where: { id: currentQuizId, tenantId },
        include: { questions: { include: { options: true } } },
      });
    });

    audit("QUIZ_SAVE", { req, actorId: req.user?.id, tenantId }, { lessonId, quizId: quiz!.id });

    res.status(200).json({ message: "تم حفظ الاختبار بنجاح", quiz });
  } catch (error: any) {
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

    const quiz = await prisma.quiz.findFirst({ where: { lessonId, tenantId } });
    if (!quiz) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    await prisma.quiz.delete({ where: { id: quiz.id } });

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

    if (!(await assertQuizAllowed(tenantId))) {
      res.status(403).json({ error: QUIZ_PLAN_GATE });
      return;
    }

    const quiz = await prisma.quiz.findFirst({
      where: { lessonId, tenantId },
      include: {
        lesson: {
          select: { isFreePreview: true, module: { select: { courseId: true } } },
        },
        questions: {
          include: { options: true },
        },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    // Students may only submit quizzes for lessons of courses they are
    // enrolled in (free-preview lessons are open to all students).
    if (req.user?.role === "STUDENT") {
      const isEnrolled =
        quiz.lesson?.isFreePreview ||
        (await prisma.enrollment.findFirst({
          where: {
            studentId: userId,
            courseId: quiz.lesson?.module?.courseId ?? "",
            tenantId,
          },
          select: { status: true },
        }));
      if (!isEnrolled || (isEnrolled !== true && isEnrolled.status !== "ACTIVE")) {
        res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس لتقديم الاختبار." });
        return;
      }
    }

    // Enforce single attempt: students can only submit each quiz once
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

            // If normalized match or substring inclusion for flexible answers
            if (
              normStudent === normSample ||
              (normSample.length >= 3 && (normStudent.includes(normSample) || normSample.includes(normStudent)))
            ) {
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

    const result = await prisma.quizResult.create({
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

    audit("QUIZ_SUBMIT", { req, actorId: userId, tenantId }, { quizId: quiz.id, scorePercentage, passed });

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
        where: { tenantId },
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
      prisma.quizResult.count({ where: { tenantId } }),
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
      },
    });

    res.json({ message: "تم تحديث درجة الإجابة بنجاح 🎉", result: updated });
  } catch (error) {
    next(error);
  }
};
