import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";
import { hasLessonAccess } from "../utils/lessonAccess";

export const markLessonComplete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = req.user?.id;
    const lessonId = req.params.lessonId as string;
    const tenantId = req.tenant?.id;
    const watchedSeconds = Number(req.body?.watchedSeconds) || 0;

    if (!studentId || !lessonId || !tenantId || typeof tenantId !== "string") {
      res.status(400).json({ error: "بيانات غير مكتملة." });
      return;
    }

    // Teachers and admins preview content; only students track course progress
    if (req.user?.role && req.user.role !== "STUDENT") {
      res.json({ progress: null });
      return;
    }

    const id = tenantId;
    const sid = studentId;

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId, deletedAt: null },
      select: { moduleId: true, isFreePreview: true, module: { select: { courseId: true, deletedAt: true, course: { select: { price: true, deletedAt: true, isPublished: true } } } } },
    }) as { moduleId: string; isFreePreview: boolean; module: { courseId: string; deletedAt: Date | null; course: { price: any; deletedAt: Date | null; isPublished: boolean } | null } } | null;

    if (!lesson?.module?.courseId) {
      res.status(404).json({ error: "Lesson not found for this tenant." });
      return;
    }

    if ((lesson.module.deletedAt || lesson.module.course?.deletedAt || !lesson.module.course?.isPublished) && !(await hasLessonAccess(sid, lessonId, tenantId))) {
      res.status(404).json({ error: "Lesson not found for this tenant." });
      return;
    }

    const isCourseFree = Number(lesson.module.course?.price) === 0;

    if (!lesson.isFreePreview && (!isCourseFree || !acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId)))) {
      if (!(await hasLessonAccess(sid, lessonId, tenantId))) {
        res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس لتسجيل تقدمك." });
        return;
      }
    }

    const existing = await prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId: sid, lessonId } },
      select: { watchedSeconds: true },
    });

    const finalWatchedSeconds = Math.max(existing?.watchedSeconds || 0, watchedSeconds);

    const progress = await prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId: sid, lessonId } },
      create: {
        studentId: sid,
        lessonId,
        tenantId: id,
        completed: true,
        completedAt: new Date(),
        watchedSeconds: finalWatchedSeconds,
      },
      update: {
        completed: true,
        completedAt: new Date(),
        watchedSeconds: finalWatchedSeconds > 0 ? finalWatchedSeconds : undefined,
      },
    });

    // Course-wide progress is intentionally NOT computed here: it cost two
    // aggregate scans over the whole course on every completion event (the
    // highest-frequency student write). The dashboard computes it in one
    // batched query instead.

    res.json({ progress });
  } catch (error) {
    next(error);
  }
};

export const updateLessonWatched = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = req.user?.id;
    const lessonId = req.params.lessonId as string;
    const tenantId = req.tenant?.id;
    const watchedSeconds = Math.min(60 * 60 * 3, Math.max(0, Number(req.body?.watchedSeconds) || 0));
    const duration = Math.min(60 * 60 * 3, Math.max(0, Number(req.body?.duration) || 0));
    const isNearEnd = duration > 10 && ((duration - watchedSeconds) <= 10 || watchedSeconds >= Math.floor(duration * 0.99));
    let shouldMarkComplete = req.body?.completed === true || isNearEnd;

    if (!studentId || !lessonId || !tenantId || typeof tenantId !== "string") {
      res.status(400).json({ error: "بيانات غير مكتملة." });
      return;
    }

    // Teachers and admins preview content; only students track course progress
    if (req.user?.role && req.user.role !== "STUDENT") {
      res.json({ progress: null });
      return;
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId, deletedAt: null },
      select: {
        moduleId: true,
        isFreePreview: true,
        module: { select: { courseId: true, deletedAt: true, course: { select: { price: true, deletedAt: true, isPublished: true } } } },
      },
    }) as { moduleId: string; isFreePreview: boolean; module: { courseId: string; deletedAt: Date | null; course: { price: any; deletedAt: Date | null; isPublished: boolean } | null } } | null;

    if (!lesson?.module?.courseId) {
      res.status(404).json({ error: "Lesson not found for this tenant." });
      return;
    }

    if ((lesson.module.deletedAt || lesson.module.course?.deletedAt || !lesson.module.course?.isPublished) && !(await hasLessonAccess(studentId, lessonId, tenantId))) {
      res.status(404).json({ error: "Lesson not found for this tenant." });
      return;
    }

    // Mirror markLessonComplete: free courses are open to every student of the
    // tenant, so watch-time tracking must accept them too.
    const isCourseFree = Number(lesson.module.course?.price) === 0;

    if (!lesson.isFreePreview && (!isCourseFree || !acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId)))) {
      if (!(await hasLessonAccess(studentId, lessonId, tenantId))) {
        res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس لتسجيل تقدمك." });
        return;
      }
    }

    const existing = await prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId, lessonId } },
      select: { watchedSeconds: true, completed: true },
    });

    const newWatchedSeconds = Math.max(existing?.watchedSeconds || 0, watchedSeconds);

    // Fallback: If duration wasn't supplied or was 0, check against the known max watchedSeconds
    if (!shouldMarkComplete && !existing?.completed && newWatchedSeconds > 30) {
      const maxAgg = await prisma.lessonProgress.aggregate({
        where: { lessonId, tenantId },
        _max: { watchedSeconds: true },
      });
      const knownDuration = Math.max(duration, maxAgg._max.watchedSeconds || 0);
      if (knownDuration > 30 && ((knownDuration - newWatchedSeconds) <= 10 || newWatchedSeconds >= Math.floor(knownDuration * 0.99))) {
        shouldMarkComplete = true;
      }
    }

    const finalCompleted = existing?.completed || shouldMarkComplete;

    const progress = await prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId, lessonId } },
      create: {
        studentId,
        lessonId,
        tenantId,
        completed: finalCompleted,
        completedAt: finalCompleted ? new Date() : null,
        watchedSeconds: newWatchedSeconds,
      },
      update: {
        watchedSeconds: newWatchedSeconds > 0 ? newWatchedSeconds : undefined,
        ...(finalCompleted ? { completed: true, completedAt: existing?.completed ? undefined : new Date() } : {}),
      },
    });

    res.json({
      progress: {
        lessonId: progress.lessonId,
        watchedSeconds: progress.watchedSeconds,
        completed: progress.completed,
        completedAt: progress.completedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getLessonProgress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const sid = req.user?.id;
    const courseId = req.params.courseId as string;
    const tid = req.tenant?.id;

    if (!sid || !tid || typeof tid !== "string") {
      res.status(400).json({ error: "بيانات غير مكتملة." });
      return;
    }

    const studentId = sid;
    const tenantId = tid;

    const where: any = { studentId, lesson: { tenantId } };
    if (courseId) {
      where.lesson = { ...where.lesson, module: { courseId } };
    }

    const progress = await prisma.lessonProgress.findMany({
      where,
      select: { lessonId: true, completed: true, completedAt: true, watchedSeconds: true },
    });

    res.json({ progress });
  } catch (error) {
    next(error);
  }
};

export const getStudentDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const sid = req.user?.id;
    const tid = req.tenant?.id;

    if (!sid || !tid || typeof tid !== "string") {
      res.status(400).json({ error: "بيانات غير مكتملة." });
      return;
    }

    const studentId = sid;
    const tenantId = tid;

    const active = { studentId, tenantId, status: "ACTIVE" as const };
    const [courses, completedProgress] = await Promise.all([
      prisma.course.findMany({
        where: {
          tenantId,
          OR: [
            { enrollments: { some: active } },
            { modules: { some: { tenantId, moduleEnrollments: { some: active } } } },
            { modules: { some: { tenantId, lessons: { some: {
              tenantId, deletedAt: null, lessonEnrollments: { some: active },
            } } } } },
          ],
        },
        select: {
          id: true, title: true, description: true, thumbnailUrl: true,
          enrollments: { where: active, select: { createdAt: true } },
          modules: {
            where: { tenantId },
            select: {
              deletedAt: true,
              moduleEnrollments: { where: active, select: { createdAt: true } },
              lessons: {
                where: { tenantId, deletedAt: null },
                select: { id: true, lessonEnrollments: { where: active, select: { createdAt: true } } },
              },
            },
          },
        },
      }),
      prisma.lessonProgress.findMany({
        where: { studentId, tenantId, completed: true, lesson: { deletedAt: null } },
        select: { lessonId: true },
      }),
    ]);
    const completed = new Set(completedProgress.map((row) => row.lessonId));

    const coursesWithProgress = courses.flatMap((course) => {
      const dates = course.enrollments.map((row) => row.createdAt);
      const fullCourseGrantedAt = dates[0];
      const lessons = course.modules.flatMap((module) => {
        const fullCourseCoversModule = Boolean(fullCourseGrantedAt && (!module.deletedAt || fullCourseGrantedAt <= module.deletedAt));
        dates.push(...module.moduleEnrollments.map((row) => row.createdAt));
        return module.lessons.filter((lesson) => {
          dates.push(...lesson.lessonEnrollments.map((row) => row.createdAt));
          return fullCourseCoversModule || module.moduleEnrollments.length > 0 || lesson.lessonEnrollments.length > 0;
        });
      });
      dates.sort((a, b) => b.getTime() - a.getTime());
      const enrolledAt = dates[0];
      if (!enrolledAt) return [];

      const totalLessons = lessons.length;
      const completedLessons = lessons.filter((lesson) => completed.has(lesson.id)).length;
      return [{
        id: course.id,
        title: course.title,
        description: course.description,
        thumbnailUrl: course.thumbnailUrl,
        enrolledAt,
        totalLessons,
        completedLessons,
        progressPercent: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
      }];
    }).sort((a, b) => b.enrolledAt.getTime() - a.enrolledAt.getTime());

    // Quiz results summary
    const quizResults = await prisma.quizResult.findMany({
      where: { studentId, tenantId },
      include: {
        quiz: {
          include: {
            lesson: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    // Pending payments
    const pendingReceipts = await prisma.paymentReceipt.findMany({
      where: { studentId, tenantId, status: "PENDING" },
      include: {
        course: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    res.json({
      courses: coursesWithProgress,
      quizResults: quizResults.map((r) => ({
        id: r.id,
        quizTitle: r.quiz.title,
        lessonTitle: r.quiz.lesson?.title,
        score: r.score,
        earnedPoints: r.earnedPoints,
        totalPoints: r.totalPoints,
        passed: r.passed,
        createdAt: r.createdAt,
      })),
      pendingReceipts: pendingReceipts.map((p) => ({
        id: p.id,
        courseTitle: p.course?.title || "دورة",
        amount: Number(p.amount),
        status: p.status,
        createdAt: p.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};
