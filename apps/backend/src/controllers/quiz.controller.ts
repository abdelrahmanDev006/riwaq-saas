import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId } from "../utils/request";
import { audit } from "../utils/audit";

export const getQuizByLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    const quiz = await prisma.quiz.findUnique({
      where: { lessonId },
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
    const { title, passingScore, questions } = req.body;

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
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
      const existing = await tx.quiz.findUnique({ where: { lessonId } });
      if (existing) {
        await tx.quizQuestion.deleteMany({ where: { quizId: existing.id } });
      }

      return tx.quiz.upsert({
        where: { lessonId },
        update: {
          title: title.trim(),
          passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
          questions: {
            create: questions.map((q: any) => ({
              questionText: q.questionText.trim(),
              type: (q.type as any) || "MCQ",
              points: Number(q.points) || 1,
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
              options: {
                create: (q.options || []).map((opt: any) => ({
                  optionText: opt.optionText.trim(),
                  isCorrect: !!opt.isCorrect,
                })),
              },
            })),
          },
        },
        create: {
          title: title.trim(),
          passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
          lessonId,
          tenantId,
          questions: {
            create: questions.map((q: any) => ({
              questionText: q.questionText.trim(),
              type: (q.type as any) || "MCQ",
              points: Number(q.points) || 1,
              sampleAnswer: q.sampleAnswer ? q.sampleAnswer.trim() : null,
              options: {
                create: (q.options || []).map((opt: any) => ({
                  optionText: opt.optionText.trim(),
                  isCorrect: !!opt.isCorrect,
                })),
              },
            })),
          },
        },
        include: {
          questions: {
            include: { options: true },
          },
        },
      });
    });

    audit("QUIZ_SAVE", { req, actorId: req.user?.id, tenantId }, { lessonId, quizId: quiz.id });

    res.status(200).json({ message: "تم حفظ الاختبار بنجاح", quiz });
  } catch (error) {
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

    const quiz = await prisma.quiz.findUnique({ where: { lessonId } });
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

    const quiz = await prisma.quiz.findUnique({
      where: { lessonId },
      include: {
        questions: {
          include: { options: true },
        },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: "Quiz not found." });
      return;
    }

    let totalPoints = 0;
    let earnedPoints = 0;

    for (const question of quiz.questions) {
      const qPoints = question.points || 1;
      totalPoints += qPoints;

      const studentAnswer = answers?.[question.id];

      if (question.type === "ESSAY") {
        if (typeof studentAnswer === "string" && studentAnswer.trim().length > 0) {
          earnedPoints += qPoints;
        }
      } else {
        if (studentAnswer) {
          const correctOption = question.options.find((opt) => opt.isCorrect);
          if (correctOption && (correctOption.id === studentAnswer || correctOption.optionText === studentAnswer)) {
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

    const submissions = await prisma.quizResult.findMany({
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
    });

    res.json({ submissions });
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
