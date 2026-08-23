import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import bcrypt from "bcrypt";
import { BCRYPT_ROUNDS } from "../utils/authTokens";
import { getPlanLimits } from "../config/plans";
import { isNonEmptyString } from "../utils/request";
import { isTenantObjectKey } from "../utils/storage";
import { audit } from "../utils/audit";
import { cacheGet, cacheSet } from "../utils/cache";

export const getTenantStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const [tenant, totalStudents, totalCourses, revenueAggregation, subRevenueAggregation] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, subdomain: true, plan: true, status: true },
      }),
      prisma.user.count({ where: { tenantId, role: "STUDENT", deletedAt: null } }),
      prisma.course.count({ where: { tenantId } }),
      prisma.paymentReceipt.aggregate({
        _sum: { amount: true },
        where: { tenantId, status: "APPROVED" },
      }),
      prisma.subscriptionPayment.aggregate({
        _sum: { amount: true },
        where: { tenantId, status: "APPROVED" },
      }),
    ]);

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const receiptRevenue = revenueAggregation._sum.amount ? Number(revenueAggregation._sum.amount) : 0;
    const subRevenue = subRevenueAggregation._sum.amount ? Number(subRevenueAggregation._sum.amount) : 0;
    const totalRevenue = receiptRevenue + subRevenue;
    const planLimits = getPlanLimits(tenant.plan);

    res.json({
      stats: {
        totalStudents,
        totalCourses,
        totalRevenue,
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        subdomain: tenant.subdomain,
        plan: tenant.plan,
        status: tenant.status,
      },
      planLimits,
      usage: {
        coursesUsed: totalCourses,
        coursesLimit: planLimits.maxCourses,
        studentsUsed: totalStudents,
        studentsLimit: planLimits.maxStudents,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTenantSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    const userId = req.user?.id;
    if (!tenantId || !userId) {
      res.status(400).json({ error: "Context missing" });
      return;
    }

    const [tenant, user] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          subdomain: true,
          vodafoneCashNumber: true,
          instaPayId: true,
          paymentInstructions: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          passwordHash: true,
        },
      }),
    ]);

    if (user) {
      const { passwordHash, ...safeUser } = user;
      res.json({ tenant, user: { ...safeUser, hasPassword: !!passwordHash } });
      return;
    }

    res.json({ tenant, user });
  } catch (error) {
    next(error);
  }
};

export const updateTenantSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    const userId = req.user?.id;
    if (!tenantId || !userId) {
      res.status(400).json({ error: "Context missing" });
      return;
    }

    const { academyName, subdomain, vodafoneCashNumber, instaPayId, paymentInstructions, firstName, lastName, phone, currentPassword, newPassword, avatarUrl } = req.body;

    // Update User Profile
    const userUpdateData: any = {};
    if (isNonEmptyString(firstName)) userUpdateData.firstName = firstName.trim();
    if (isNonEmptyString(lastName)) userUpdateData.lastName = lastName.trim();
    if (phone !== undefined) userUpdateData.phone = phone ? phone.trim() : null;

    if (avatarUrl !== undefined) {
      if (avatarUrl === "" || avatarUrl === null) {
        userUpdateData.avatarUrl = null;
      } else if (typeof avatarUrl === "string" && isTenantObjectKey(avatarUrl, tenantId, "avatars")) {
        userUpdateData.avatarUrl = avatarUrl.trim();
      } else {
        res.status(400).json({ error: "صورة الملف الشخصي غير صالحة." });
        return;
      }
    }

    if (isNonEmptyString(newPassword)) {
      if (newPassword.length < 12) {
        res.status(400).json({ error: "كلمة المرور الجديدة يجب ألا تقل عن 12 حرفاً." });
        return;
      }
      if (!isNonEmptyString(currentPassword)) {
        res.status(400).json({ error: "كلمة المرور الحالية مطلوبة لتغيير كلمة المرور." });
        return;
      }
      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!currentUser?.passwordHash) {
        res.status(400).json({ error: "لا يمكن تغيير كلمة المرور للحسابات المرتبطة بتسجيل دخول خارجي." });
        return;
      }
      const match = await bcrypt.compare(currentPassword, currentUser.passwordHash);
      if (!match) {
        res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة." });
        return;
      }
      userUpdateData.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    }

    // Update Tenant
    const tenantUpdateData: any = {};
    if (isNonEmptyString(academyName)) tenantUpdateData.name = academyName.trim();
    if (vodafoneCashNumber !== undefined) tenantUpdateData.vodafoneCashNumber = vodafoneCashNumber ? vodafoneCashNumber.trim() : null;
    if (instaPayId !== undefined) tenantUpdateData.instaPayId = instaPayId ? instaPayId.trim() : null;
    if (paymentInstructions !== undefined) tenantUpdateData.paymentInstructions = paymentInstructions ? paymentInstructions.trim() : null;

    let subdomainChanged = false;
    let newSubdomainClean = "";

    if (isNonEmptyString(subdomain)) {
      const currentTenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { subdomain: true } });
      newSubdomainClean = subdomain.trim().toLowerCase();

      if (currentTenant && newSubdomainClean !== currentTenant.subdomain) {
        // Validate format: 3 to 30 lowercase alphanumeric and hyphens
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(newSubdomainClean) || newSubdomainClean.length < 3 || newSubdomainClean.length > 30) {
          res.status(400).json({
            error: "الرابط الفرعي يجب أن يتكون من 3 إلى 30 حرفاً إنجليزياً أو أرقام وشرطات فقط وبدون مسافات أو رموز خاصة.",
          });
          return;
        }

        const RESERVED_SUBDOMAINS = [
          "admin", "api", "www", "app", "auth", "support", "billing", "mail",
          "status", "portal", "static", "assets", "cdn", "staging", "test", "demo",
          "riwaq", "dashboard", "course", "courses", "lesson", "lessons", "quiz",
          "quizzes", "payment", "payments", "login", "register", "pricing", "account",
        ];

        if (RESERVED_SUBDOMAINS.includes(newSubdomainClean)) {
          res.status(400).json({ error: "هذا الرابط الفرعي محجوز ككلمة سيادية للنظام. يرجى اختيار رابط آخر." });
          return;
        }

        const existingTenant = await prisma.tenant.findFirst({
          where: { subdomain: newSubdomainClean, id: { not: tenantId } },
        });

        if (existingTenant) {
          res.status(400).json({ error: "هذا الرابط الفرعي محجوز بالفعل لمعلم أو أكاديمية أخرى." });
          return;
        }

        tenantUpdateData.subdomain = newSubdomainClean;
        subdomainChanged = true;
      }
    }

    await Promise.all([
      prisma.user.update({
        where: { id: userId },
        data: userUpdateData,
      }),
      prisma.tenant.update({
        where: { id: tenantId },
        data: tenantUpdateData,
      }),
    ]);

    audit("PAYMENT_SETTINGS_UPDATE", { req, actorId: userId, tenantId }, { academyName, vodafoneCashNumber, subdomainChanged, newSubdomain: newSubdomainClean });

    res.json({
      message: subdomainChanged
        ? "تم تحديث الإعدادات والرابط الفرعي بنجاح! جاري تحويلك للرابط الجديد..."
        : "تم تحديث الإعدادات والبيانات بنجاح!",
      subdomainChanged,
      newSubdomain: subdomainChanged ? newSubdomainClean : undefined,
    });
  } catch (error) {
    next(error);
  }
};

export const getTenantAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    if (!tenantId) { res.status(403).json({ error: "Tenant context required" }); return; }

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } });
    if (!tenant || !getPlanLimits(tenant.plan).allowAdvancedAnalytics) {
      res.status(403).json({
        error: "التقارير المتقدمة والتحليلات غير متاحة في باقتك الحالية. قم بالترقية إلى الباقة الاحترافية على الأقل لتفعيلها.",
      });
      return;
    }

    const cacheKey = `tenant:analytics:${tenantId}`;
    const cached = cacheGet<any>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalStudents, newStudentsThisMonth, totalCourses, activeEnrollments,
      totalRevenue, approvedPayments, quizPassRate,
      courseProgress, monthlyRevenue,
      lessonCompletions, totalWatchedSecondsAgg, pendingPayments, paymentStatus,
      monthlyEnrollments, quizStats, needsGradingCount,
      reviewStats, ratingDistribution,
      courseRevenueRows, courseEnrollmentRows, courseQuizRows,
    ] = await Promise.all([
      prisma.user.count({ where: { tenantId, role: "STUDENT" } }),
      prisma.user.count({ where: { tenantId, role: "STUDENT", createdAt: { gte: monthStart } } }),
      prisma.course.count({ where: { tenantId } }),
      prisma.enrollment.count({ where: { tenantId, status: "ACTIVE" } }),
      prisma.paymentReceipt.aggregate({ where: { tenantId, status: "APPROVED" }, _sum: { amount: true } }),
      prisma.paymentReceipt.count({ where: { tenantId, status: "APPROVED" } }),
      // Quiz pass rate (single aggregate)
      prisma.quizResult.groupBy({
        by: ["passed"],
        where: { tenantId },
        _count: { _all: true },
      }).then((groups) => {
        const total = groups.reduce((s, g) => s + g._count._all, 0);
        const passed = groups.find((g) => g.passed)?._count._all ?? 0;
        return total > 0 ? Math.round((passed / total) * 100) : 0;
      }),
      // Course progress (completion per course, batched)
      (async () => {
        const courses = await prisma.course.findMany({
          where: { tenantId, isPublished: true },
          select: {
            id: true, title: true,
            modules: { select: { lessons: { select: { id: true } } } },
            _count: { select: { enrollments: { where: { status: "ACTIVE" } } } },
          },
          take: 6,
        });
        const courseIds = courses.map((c) => c.id);
        const completedGroups = courseIds.length > 0
          ? await prisma.lessonProgress.groupBy({
              by: ["lessonId"],
              where: {
                tenantId,
                completed: true,
                lesson: { module: { courseId: { in: courseIds } } },
              },
              _count: { _all: true },
            })
          : [];
        const lessonIdsByCourse = new Map<string, Set<string>>();
        for (const c of courses) {
          const set = new Set<string>();
          for (const m of c.modules) for (const l of m.lessons) set.add(l.id);
          lessonIdsByCourse.set(c.id, set);
        }
        const completedByCourse = new Map<string, number>();
        for (const g of completedGroups) {
          for (const [courseId, lessonIds] of lessonIdsByCourse) {
            if (lessonIds.has(g.lessonId)) {
              completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + g._count._all);
            }
          }
        }
        return courses.map((c) => {
          const totalLessons = c.modules.reduce((s, m) => s + m.lessons.length, 0);
          return {
            id: c.id,
            title: c.title,
            students: c._count.enrollments,
            totalLessons,
            completedLessons: completedByCourse.get(c.id) ?? 0,
          };
        });
      })(),
      // Monthly revenue (last 6 months, single query)
      prisma.$queryRaw<{ month: Date; revenue: string | number }[]>`
        SELECT date_trunc('month', "createdAt") AS month, COALESCE(SUM(amount), 0) AS revenue
        FROM "PaymentReceipt"
        WHERE "tenantId" = ${tenantId} AND status = 'APPROVED' AND "createdAt" >= ${sixMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `.then((rows) => {
        const byMonth = new Map<string, number>();
        for (const row of rows) {
          const d = new Date(row.month);
          byMonth.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, Number(row.revenue));
        }
        const months: { month: string; revenue: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({
            month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
            revenue: byMonth.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`) ?? 0,
          });
        }
        return months;
      }),
      // Total completed lessons across the academy (engagement)
      prisma.lessonProgress.count({ where: { tenantId, completed: true } }),
      // Total watched seconds across the academy
      prisma.lessonProgress.aggregate({
        where: { tenantId },
        _sum: { watchedSeconds: true },
      }),
      // Pending payments (amount waiting for review)
      prisma.paymentReceipt.aggregate({
        where: { tenantId, status: "PENDING" },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      // Payment status breakdown
      prisma.paymentReceipt.groupBy({
        by: ["status"],
        where: { tenantId },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      // Monthly enrollments (last 6 months, single query)
      prisma.$queryRaw<{ month: Date; count: string | number }[]>`
        SELECT date_trunc('month', "createdAt") AS month, COUNT(*)::int AS count
        FROM "Enrollment"
        WHERE "tenantId" = ${tenantId} AND "createdAt" >= ${sixMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `.then((rows) => {
        const byMonth = new Map<string, number>();
        for (const row of rows) {
          const d = new Date(row.month);
          byMonth.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, Number(row.count));
        }
        const months: { month: string; enrollments: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({
            month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
            enrollments: byMonth.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`) ?? 0,
          });
        }
        return months;
      }),
      // Quiz attempts: average score + total attempts
      prisma.quizResult.aggregate({
        where: { tenantId },
        _avg: { score: true },
        _count: { _all: true },
      }),
      // Quizzes still needing manual grading
      prisma.quizResult.count({ where: { tenantId, needsGrading: true } }),
      // Review stats for the academy
      prisma.courseReview.aggregate({
        where: { tenantId },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      // Rating distribution (1..5)
      prisma.courseReview.groupBy({
        by: ["rating"],
        where: { tenantId },
        _count: { _all: true },
      }),
      // Per-course approved revenue
      prisma.paymentReceipt.groupBy({
        by: ["courseId"],
        where: { tenantId, status: "APPROVED" },
        _sum: { amount: true },
      }),
      // Per-course active enrollments
      prisma.enrollment.groupBy({
        by: ["courseId"],
        where: { tenantId, status: "ACTIVE" },
        _count: { _all: true },
      }),
      // Per-course quiz totals + pass counts (raw, single query)
      prisma.$queryRaw<{ courseId: string | null; total: number; passed: number }[]>`
        SELECT m."courseId", COUNT(*)::int AS total, COUNT(*) FILTER (WHERE r.passed)::int AS passed
        FROM "QuizResult" r
        JOIN "Quiz" q ON q.id = r."quizId"
        JOIN "Lesson" l ON l.id = q."lessonId"
        JOIN "Module" m ON m.id = l."moduleId"
        WHERE r."tenantId" = ${tenantId}
        GROUP BY m."courseId"
      `,
    ]);

    // --- Enrich courses with revenue, enrollments, quiz pass rate & ratings ---
    const revenueByCourse = new Map<string | null, number>();
    for (const g of courseRevenueRows) revenueByCourse.set(g.courseId, Number(g._sum.amount || 0));
    const enrollByCourse = new Map<string | null, number>();
    for (const g of courseEnrollmentRows) enrollByCourse.set(g.courseId, g._count._all);
    const quizByCourse = new Map<string | null, { total: number; passed: number }>();
    for (const row of courseQuizRows) {
      quizByCourse.set(row.courseId, { total: row.total, passed: row.passed });
    }

    const academyTotalWatchedSeconds = totalWatchedSecondsAgg._sum.watchedSeconds || 0;
    const totalWatchHours = Number((academyTotalWatchedSeconds / 3600).toFixed(1));
    const totalWatchMinutes = Math.round(academyTotalWatchedSeconds / 60);

    const courseList = await prisma.course.findMany({
      where: { tenantId, isPublished: true },
      select: {
        id: true,
        title: true,
        price: true,
        ratingAvg: true,
        ratingCount: true,
      },
    });
    const completedByCourse = new Map<string, number>();
    for (const c of courseProgress) completedByCourse.set(c.id, c.completedLessons);

    const courses = courseList.map((c) => {
      const q = quizByCourse.get(c.id);
      const progress = courseProgress.find((p) => p.id === c.id);
      const totalLessons = progress?.totalLessons ?? 0;
      const completedLessons = completedByCourse.get(c.id) ?? 0;
      const completionRate = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / (totalLessons * Math.max(progress?.students ?? 0, 1))) * 100)) : 0;
      return {
        id: c.id,
        title: c.title,
        price: Number(c.price),
        revenue: revenueByCourse.get(c.id) ?? 0,
        activeStudents: enrollByCourse.get(c.id) ?? 0,
        averageRating: Number(c.ratingAvg) || 0,
        ratingCount: c.ratingCount,
        completionRate,
        totalLessons,
        completedLessons,
        quizPassRate: q && q.total > 0 ? Math.round((q.passed / q.total) * 100) : null,
        quizAttempts: q?.total ?? 0,
      };
    });

    const topCourses = [...courses]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((c) => ({ id: c.id, title: c.title, revenue: c.revenue }));

    const pendingCount = pendingPayments._count._all;
    const paymentBreakdown = paymentStatus.map((g) => ({
      status: g.status,
      count: g._count._all,
      amount: Number(g._sum.amount || 0),
    }));

    const result = {
      overview: {
        totalStudents, newStudentsThisMonth, totalCourses, activeEnrollments,
        totalRevenue: Number(totalRevenue._sum.amount || 0),
        approvedPayments, quizPassRate,
        pendingPayments: pendingCount,
        pendingRevenue: Number(pendingPayments._sum.amount || 0),
        lessonCompletions,
        totalWatchHours,
        totalWatchMinutes,
        quizAttempts: quizStats._count._all,
        averageScore: Math.round(quizStats._avg.score || 0),
        needsGrading: needsGradingCount,
        reviewCount: reviewStats._count._all,
        averageRating: Number((reviewStats._avg.rating || 0).toFixed(1)),
      },
      courseProgress,
      monthlyRevenue,
      monthlyEnrollments,
      paymentBreakdown,
      ratingDistribution,
      topCourses,
      courses,
    };

    cacheSet(cacheKey, result, 60_000); // 60 seconds TTL
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const getCourseAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    const courseId = req.params.courseId as string;
    if (!tenantId || !courseId) {
      res.status(400).json({ error: "بيانات غير مكتملة." });
      return;
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { plan: true },
    });
    if (!tenant || !getPlanLimits(tenant.plan).allowAdvancedAnalytics) {
      res.status(403).json({
        error: "ميزة إحصائيات المشاهدة وتفاعل الطلاب متاحة فقط في باقة PRO فما فوق. يرجى ترقية باقتك للاستفادة منها.",
        code: "PLAN_UPGRADE_REQUIRED",
        requiredPlan: "PRO",
      });
      return;
    }

    const course = await prisma.course.findFirst({
      where: { id: courseId, tenantId },
      include: {
        modules: {
          orderBy: { order: "asc" },
          include: {
            lessons: {
              orderBy: { order: "asc" },
              select: {
                id: true,
                title: true,
                order: true,
                isFreePreview: true,
                videoUrl: true,
              },
            },
          },
        },
        enrollments: {
          where: { status: "ACTIVE" },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                avatarUrl: true,
                studentCode: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      res.status(404).json({ error: "الكورس غير موجود." });
      return;
    }

    const allLessons = course.modules.flatMap((m) =>
      m.lessons.map((l) => ({ ...l, moduleTitle: m.title, moduleId: m.id }))
    );
    const lessonIds = allLessons.map((l) => l.id);

    const progressRecords = lessonIds.length > 0
      ? await prisma.lessonProgress.findMany({
          where: {
            tenantId,
            lessonId: { in: lessonIds },
          },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                avatarUrl: true,
                studentCode: true,
              },
            },
          },
        })
      : [];

    const totalLessons = allLessons.length;
    const enrolledStudentsCount = course.enrollments.length;

    const studentWatchedMap = new Map<string, {
      student: { id: string; name: string; email: string; phone: string; avatarUrl: string | null; studentCode: string | null };
      watchedSeconds: number;
      completedLessonsCount: number;
      lastWatchedAt: Date;
    }>();

    const lessonStatsMap = new Map<string, {
      uniqueViewers: Set<string>;
      totalWatchedSeconds: number;
      completedCount: number;
    }>();

    for (const l of allLessons) {
      lessonStatsMap.set(l.id, {
        uniqueViewers: new Set<string>(),
        totalWatchedSeconds: 0,
        completedCount: 0,
      });
    }

    let courseTotalWatchedSeconds = 0;
    let courseTotalCompletions = 0;

    for (const record of progressRecords) {
      const { studentId, lessonId, watchedSeconds, completed, updatedAt, student } = record;
      courseTotalWatchedSeconds += watchedSeconds || 0;
      if (completed) courseTotalCompletions += 1;

      if (!studentWatchedMap.has(studentId)) {
        const enrolled = course.enrollments.find((e) => e.studentId === studentId);
        const s = student || enrolled?.student;
        const fullName = s ? `${s.firstName || ""} ${s.lastName || ""}`.trim() || s.email : "طالب";
        studentWatchedMap.set(studentId, {
          student: {
            id: studentId,
            name: fullName,
            email: s?.email || "",
            phone: s?.phone || "",
            avatarUrl: s?.avatarUrl || null,
            studentCode: s?.studentCode || null,
          },
          watchedSeconds: 0,
          completedLessonsCount: 0,
          lastWatchedAt: updatedAt,
        });
      }
      const sEntry = studentWatchedMap.get(studentId)!;
      sEntry.watchedSeconds += watchedSeconds || 0;
      if (completed) sEntry.completedLessonsCount += 1;
      if (updatedAt > sEntry.lastWatchedAt) sEntry.lastWatchedAt = updatedAt;

      const lEntry = lessonStatsMap.get(lessonId);
      if (lEntry) {
        if ((watchedSeconds || 0) > 0 || completed) {
          lEntry.uniqueViewers.add(studentId);
        }
        lEntry.totalWatchedSeconds += watchedSeconds || 0;
        if (completed) lEntry.completedCount += 1;
      }
    }

    const uniqueStudentsCount = studentWatchedMap.size;
    const avgWatchedSecondsPerStudent = uniqueStudentsCount > 0
      ? Math.round(courseTotalWatchedSeconds / uniqueStudentsCount)
      : 0;

    const possibleTotalCompletions = Math.max(1, (enrolledStudentsCount || uniqueStudentsCount || 1) * Math.max(1, totalLessons));
    const completionPercentage = Math.min(100, Math.round((courseTotalCompletions / possibleTotalCompletions) * 100));

    const lessonsAnalytics = allLessons.map((l) => {
      const stats = lessonStatsMap.get(l.id) || { uniqueViewers: new Set(), totalWatchedSeconds: 0, completedCount: 0 };
      const viewersCount = stats.uniqueViewers.size;
      const targetCount = enrolledStudentsCount > 0 ? enrolledStudentsCount : Math.max(1, viewersCount);
      const lessonCompletionRate = Math.min(100, Math.round((stats.completedCount / targetCount) * 100));

      return {
        id: l.id,
        title: l.title,
        moduleId: l.moduleId,
        moduleTitle: l.moduleTitle,
        order: l.order,
        isFreePreview: l.isFreePreview,
        hasVideo: !!l.videoUrl,
        viewersCount,
        totalWatchedSeconds: stats.totalWatchedSeconds,
        totalWatchedMinutes: Math.round(stats.totalWatchedSeconds / 60),
        completedCount: stats.completedCount,
        completionRate: lessonCompletionRate,
      };
    });

    const studentListMap = new Map<string, any>();

    for (const e of course.enrollments) {
      const watchedData = studentWatchedMap.get(e.studentId);
      const completedCount = watchedData?.completedLessonsCount || 0;
      const progressPercent = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;
      const fullName = `${e.student.firstName || ""} ${e.student.lastName || ""}`.trim() || e.student.email;

      studentListMap.set(e.studentId, {
        id: e.student.id,
        name: fullName,
        email: e.student.email,
        phoneNumber: e.student.phone || "",
        avatarUrl: e.student.avatarUrl,
        studentCode: e.student.studentCode,
        isEnrolled: true,
        enrolledAt: e.createdAt,
        totalWatchedSeconds: watchedData?.watchedSeconds || 0,
        totalWatchedMinutes: Math.round((watchedData?.watchedSeconds || 0) / 60),
        completedLessonsCount: completedCount,
        progressPercent,
        lastWatchedAt: watchedData?.lastWatchedAt || e.createdAt,
      });
    }

    for (const [sId, sData] of studentWatchedMap.entries()) {
      if (!studentListMap.has(sId)) {
        const completedCount = sData.completedLessonsCount || 0;
        const progressPercent = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;
        studentListMap.set(sId, {
          id: sData.student.id,
          name: sData.student.name,
          email: sData.student.email,
          phoneNumber: sData.student.phone || "",
          avatarUrl: sData.student.avatarUrl,
          studentCode: sData.student.studentCode,
          isEnrolled: false,
          enrolledAt: null,
          totalWatchedSeconds: sData.watchedSeconds,
          totalWatchedMinutes: Math.round(sData.watchedSeconds / 60),
          completedLessonsCount: completedCount,
          progressPercent,
          lastWatchedAt: sData.lastWatchedAt,
        });
      }
    }

    const students = Array.from(studentListMap.values()).sort((a, b) => b.totalWatchedSeconds - a.totalWatchedSeconds);

    res.json({
      course: {
        id: course.id,
        title: course.title,
        price: Number(course.price),
        isPublished: course.isPublished,
        totalLessons,
        enrolledStudentsCount,
      },
      summary: {
        uniqueViewers: uniqueStudentsCount,
        totalWatchedSeconds: courseTotalWatchedSeconds,
        totalWatchedMinutes: Math.round(courseTotalWatchedSeconds / 60),
        totalWatchedHours: Number((courseTotalWatchedSeconds / 3600).toFixed(1)),
        avgWatchedSecondsPerStudent,
        avgWatchedMinutesPerStudent: Math.round(avgWatchedSecondsPerStudent / 60),
        completionPercentage,
        totalCompletions: courseTotalCompletions,
      },
      lessons: lessonsAnalytics,
      students,
    });
  } catch (error) {
    next(error);
  }
};
