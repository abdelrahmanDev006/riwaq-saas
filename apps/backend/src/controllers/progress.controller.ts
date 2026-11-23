import { hasLessonAccess } from "../utils/lessonAccess";
import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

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
      select: { moduleId: true, isFreePreview: true, module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } } },
    }) as { moduleId: string; isFreePreview: boolean; module: { courseId: string; course: { price: any; deletedAt: Date | null } | null } } | null;

    if (!lesson?.module?.courseId || lesson.module.course?.deletedAt) {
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
        module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } },
      },
    }) as { moduleId: string; isFreePreview: boolean; module: { courseId: string; course: { price: any; deletedAt: Date | null } | null } } | null;

    if (!lesson?.module?.courseId || lesson.module.course?.deletedAt) {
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

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId, tenantId, status: "ACTIVE",course:{deletedAt:null} },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            description: true,
            thumbnailUrl: true,
            isArchived:true,
            modules: {
              where: { deletedAt: null },
              select: {
                id: true,
                lessons: { where: { deletedAt: null }, select: { id: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Single batched query for all completed lessons (no N+1 per enrollment)
    const completedProgress = await prisma.lessonProgress.findMany({
      where: { studentId, tenantId, completed: true, lesson: { deletedAt: null } },
      select: { lesson: { select: { module: { select: { courseId: true } } } } },
    });
    const completedByCourse = new Map<string, number>();
    for (const entry of completedProgress) {
      const courseId = entry.lesson?.module?.courseId;
      if (courseId) {
        completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1);
      }
    }

    const coursesWithProgress = enrollments.map((enrollment) => {
        const totalLessons = enrollment.course.modules.reduce(
          (sum, m) => sum + m.lessons.length, 0
        );
        const completedLessons = completedByCourse.get(enrollment.course.id) ?? 0;
        return {
          id: enrollment.course.id,
          title: enrollment.course.title,
          description: enrollment.course.description,
          thumbnailUrl: enrollment.course.thumbnailUrl,
          isArchived:enrollment.course.isArchived,
          enrolledLessonIds:[] as string[],
          enrolledAt: enrollment.createdAt,
          totalLessons,
          completedLessons,
          progressPercent: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
        };
      });

    const [lessonGrants, moduleGrants, partialCompletedProgress] = await Promise.all([
      prisma.lessonEnrollment.findMany({
        where: { studentId, tenantId, status: "ACTIVE", lesson: { deletedAt: null, module: { deletedAt: null, course: { deletedAt: null } } } },
        include: { lesson: { include: { module: { include: { course: true } } } } },
      }),
      prisma.moduleEnrollment.findMany({
        where: { studentId, tenantId, status: "ACTIVE", module: { deletedAt: null, course: { deletedAt: null } } },
        include: { module: { include: { course: true, lessons: { where: { deletedAt: null }, select: { id: true } } } } },
      }),
      prisma.lessonProgress.findMany({ where: { studentId, tenantId, completed: true }, select: { lessonId: true } }),
    ]);
    const wholeCourses = new Set(coursesWithProgress.map(course => course.id));
    const partial = new Map<string, typeof coursesWithProgress[number] & { lessonIds: Set<string> }>();
    function addPartial(course: Pick<(typeof lessonGrants)[number]["lesson"]["module"]["course"], "id" | "title" | "description" | "thumbnailUrl" | "isArchived">, enrolledAt: Date, ids: string[]) {
      if (wholeCourses.has(course.id)) return;
      let entry = partial.get(course.id);
      if (!entry) {
        entry = {
          id: course.id, title: course.title, description: course.description, thumbnailUrl: course.thumbnailUrl,
          isArchived: course.isArchived, enrolledAt, enrolledLessonIds: [], lessonIds: new Set(),
          totalLessons: 0, completedLessons: 0, progressPercent: 0,
        };
        partial.set(course.id, entry);
      }
      if (enrolledAt < entry.enrolledAt) entry.enrolledAt = enrolledAt;
      ids.forEach(id => entry.lessonIds.add(id));
    }
    for (const grant of lessonGrants) addPartial(grant.lesson.module.course, grant.createdAt, [grant.lessonId]);
    for (const grant of moduleGrants) addPartial(grant.module.course, grant.createdAt, grant.module.lessons.map(lesson => lesson.id));
    const completedLessonIds = new Set(partialCompletedProgress.map(progress => progress.lessonId));
    for (const { lessonIds, ...entry } of partial.values()) {
      entry.enrolledLessonIds = [...lessonIds];
      entry.totalLessons = lessonIds.size;
      entry.completedLessons = entry.enrolledLessonIds.filter(id => completedLessonIds.has(id)).length;
      entry.progressPercent = entry.totalLessons > 0 ? Math.round(entry.completedLessons / entry.totalLessons * 100) : 0;
      coursesWithProgress.push(entry);
    }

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
