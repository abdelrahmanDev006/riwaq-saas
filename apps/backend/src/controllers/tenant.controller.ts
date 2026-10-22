import { lockContentTenant } from "../utils/courseRights";
import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { Request, Response, NextFunction } from "express";
import { prisma, Prisma } from "@riwaq/database";
import bcrypt from "bcrypt";
import { BCRYPT_ROUNDS } from "../utils/authTokens";
import { isNonEmptyString, getPagination, paginationMeta } from "../utils/request";
import { isTenantObjectKey, isValidHttpUrl } from "../utils/storage";
import { audit } from "../utils/audit";
import { cacheGet, cacheSet, cacheDelete } from "../utils/cache";

export const getTenantStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const [tenant, totalStudents, totalCourses, revenueAggregation, entitlements] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, subdomain: true, plan: true, status: true },
      }),
      prisma.user.count({ where: { tenantId, role: "STUDENT", deletedAt: null } }),
      prisma.course.count({ where: { tenantId, deletedAt: null } }),
      prisma.paymentReceipt.aggregate({
        _sum: { amount: true },
        where: { tenantId, status: "APPROVED" },
      }),
      getTenantEntitlements(tenantId),
    ]);

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const [sellingCourses,draftCourses,archivedCourses]=await Promise.all([prisma.course.count({where:{tenantId,deletedAt:null,isPublished:true,isArchived:false}}),prisma.course.count({where:{tenantId,deletedAt:null,isPublished:false,isArchived:false}}),prisma.course.count({where:{tenantId,deletedAt:null,isArchived:true}})]);
    const receiptRevenue = revenueAggregation._sum.amount ? Number(revenueAggregation._sum.amount) : 0;
    const totalRevenue = receiptRevenue;
    const planLimits = entitlements.limits;

    res.json({
      stats: {
        totalStudents,
        totalCourses, sellingCourses, draftCourses, archivedCourses,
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
        coursesUsed: sellingCourses,
        coursesLimit: planLimits.maxCourses,
        studentsUsed: totalStudents,
        studentsLimit: planLimits.maxStudents,
      },
      lifecycle: entitlements.lifecycle,
      effectivePlan: entitlements.effectivePlan,
      isTrialActive: entitlements.isTrialActive,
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

    const canSeePaymentSettings =
      req.user?.role === "TENANT_ADMIN" ||
      req.user?.role === "SUPER_ADMIN" ||
      (req.user?.permissions ?? []).includes("manage_payments");

    const [tenant, user] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          subdomain: true,
          metaTitle: true,
          metaDescription: true,
          // Wallet numbers/instructions only for staff who manage payments.
          ...(canSeePaymentSettings
            ? { vodafoneCashNumber: true, instaPayId: true, paymentInstructions: true }
            : {}),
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
    const tenantId = req.tenant?.id || req.user?.tenantId;
    const userId = req.user?.id;
    if (!tenantId || !userId) {
      res.status(400).json({ error: "Context missing" });
      return;
    }

    const { academyName, subdomain, vodafoneCashNumber, instaPayId, paymentInstructions, firstName, lastName, phone, currentPassword, newPassword, avatarUrl, metaTitle, metaDescription } = req.body;

    // Update User Profile
    const userUpdateData: any = {};
    if (isNonEmptyString(firstName)) userUpdateData.firstName = firstName.trim();
    if (isNonEmptyString(lastName)) userUpdateData.lastName = lastName.trim();
    if (phone !== undefined) userUpdateData.phone = phone ? phone.trim() : null;

    if (avatarUrl !== undefined) {
      if (avatarUrl === "" || avatarUrl === null) {
        userUpdateData.avatarUrl = null;
      } else if (
        typeof avatarUrl === "string" &&
        (isTenantObjectKey(avatarUrl, tenantId, "avatars") ||
          avatarUrl.startsWith("platform/avatars/") ||
          isValidHttpUrl(avatarUrl))
      ) {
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

    if (metaTitle !== undefined) {
      if (metaTitle === "" || metaTitle === null) {
        tenantUpdateData.metaTitle = null;
      } else if (typeof metaTitle === "string") {
        const trimmed = metaTitle.trim();
        if (trimmed.length > 70) {
          res.status(400).json({ error: "عنوان محركات البحث (SEO Title) يجب ألا يتجاوز 70 حرفاً." });
          return;
        }
        tenantUpdateData.metaTitle = trimmed;
      }
    }

    if (metaDescription !== undefined) {
      if (metaDescription === "" || metaDescription === null) {
        tenantUpdateData.metaDescription = null;
      } else if (typeof metaDescription === "string") {
        const trimmed = metaDescription.trim();
        if (trimmed.length > 200) {
          res.status(400).json({ error: "وصف محركات البحث (SEO Description) يجب ألا يتجاوز 200 حرف." });
          return;
        }
        tenantUpdateData.metaDescription = trimmed;
      }
    }

    await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      await tx.user.update({ where: { id: userId }, data: userUpdateData });
      await tx.tenant.update({ where: { id: tenantId }, data: tenantUpdateData });
      if (userUpdateData.passwordHash) {
        await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
    });

    if (userUpdateData.passwordHash) {
      await cacheDelete(`user:${userId}`);
    }

    audit("PAYMENT_SETTINGS_UPDATE", { req, actorId: userId, tenantId }, { academyName, vodafoneCashNumber });

    res.json({
      message: "تم حفظ الإعدادات والبيانات بنجاح!",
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
    if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowAdvancedAnalytics) {
      res.status(403).json({
        error: "التقارير المتقدمة والتحليلات غير متاحة في باقتك الحالية. قم بالترقية إلى باقة ULTRA لتفعيلها.",
      });
      return;
    }

    const cacheKey = `tenant:analytics:${tenantId}`;
    const bypassCache = req.query.refresh === "true" || req.query.refresh === "1";
    const cached = cacheGet<any>(cacheKey);
    if (cached && !bypassCache) {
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
      prisma.user.count({ where: { tenantId, role: "STUDENT", deletedAt: null } }),
      prisma.user.count({ where: { tenantId, role: "STUDENT", createdAt: { gte: monthStart }, deletedAt: null } }),
      prisma.course.count({ where: { tenantId, deletedAt: null } }),
      prisma.enrollment.count({ where: { tenantId, status: "ACTIVE", student: { role: "STUDENT" } } }),
      prisma.paymentReceipt.aggregate({ where: { tenantId, status: "APPROVED" }, _sum: { amount: true } }),
      prisma.paymentReceipt.count({ where: { tenantId, status: "APPROVED" } }),
      // Quiz pass rate (single aggregate, student only)
      prisma.quizResult.groupBy({
        by: ["passed"],
        where: { tenantId, student: { role: "STUDENT" } },
        _count: { _all: true },
      }).then((groups) => {
        const total = groups.reduce((s, g) => s + g._count._all, 0);
        const passed = groups.find((g) => g.passed)?._count._all ?? 0;
        return total > 0 ? Math.round((passed / total) * 100) : 0;
      }),
      // Course progress (completion per course, batched)
      (async () => {
        const courses = await prisma.course.findMany({
          where: { tenantId, isPublished: true, deletedAt: null },
          select: {
            id: true, title: true,
            modules: { where: { deletedAt: null }, select: { lessons: { where: { deletedAt: null }, select: { id: true } } } },
            _count: { select: { enrollments: { where: { status: "ACTIVE", student: { role: "STUDENT" } } } } },
          },
        });
        const courseIds = courses.map((c) => c.id);
        const completedGroups = courseIds.length > 0
          ? await prisma.lessonProgress.groupBy({
              by: ["lessonId"],
              where: {
                tenantId,
                completed: true,
                student: { role: "STUDENT" },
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
      prisma.$queryRaw<{ month: string; revenue: string | number }[]>`
        SELECT to_char("createdAt", 'YYYY-MM') AS month, COALESCE(SUM(amount), 0)::numeric AS revenue
        FROM "PaymentReceipt"
        WHERE "tenantId" = ${tenantId} AND status = 'APPROVED' AND "createdAt" >= ${sixMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `.then((rows) => {
        const byMonth = new Map<string, number>();
        for (const row of rows) {
          byMonth.set(String(row.month), Number(row.revenue));
        }
        const months: { month: string; revenue: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
          const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
          months.push({
            month: key,
            revenue: byMonth.get(key) ?? 0,
          });
        }
        return months;
      }),
      // Total completed lessons across the academy (engagement, student only)
      prisma.lessonProgress.count({ where: { tenantId, completed: true, student: { role: "STUDENT" } } }),
      // Total watched seconds across the academy (student only)
      prisma.lessonProgress.aggregate({
        where: { tenantId, student: { role: "STUDENT" } },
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
      // Monthly enrollments (last 6 months, single query, student only)
      prisma.$queryRaw<{ month: string; count: string | number }[]>`
        SELECT to_char(e."createdAt", 'YYYY-MM') AS month, COUNT(*)::int AS count
        FROM "Enrollment" e
        JOIN "User" u ON u.id = e."studentId"
        WHERE e."tenantId" = ${tenantId} AND e."status" != 'CANCELLED' AND u."role" = 'STUDENT' AND e."createdAt" >= ${sixMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `.then((rows) => {
        const byMonth = new Map<string, number>();
        for (const row of rows) {
          byMonth.set(String(row.month), Number(row.count));
        }
        const months: { month: string; enrollments: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
          const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
          months.push({
            month: key,
            enrollments: byMonth.get(key) ?? 0,
          });
        }
        return months;
      }),
      // Quiz attempts: average score + total attempts (student only)
      prisma.quizResult.aggregate({
        where: { tenantId, student: { role: "STUDENT" } },
        _avg: { score: true },
        _count: { _all: true },
      }),
      // Quizzes still needing manual grading (student only)
      prisma.quizResult.count({ where: { tenantId, needsGrading: true, student: { role: "STUDENT" } } }),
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
      // Per-course active enrollments (student only)
      prisma.enrollment.groupBy({
        by: ["courseId"],
        where: { tenantId, status: "ACTIVE", student: { role: "STUDENT" } },
        _count: { _all: true },
      }),
      // Per-course quiz totals + pass counts (raw, single query, student only)
      prisma.$queryRaw<{ courseId: string | null; total: number; passed: number }[]>`
        SELECT m."courseId", COUNT(*)::int AS total, COUNT(*) FILTER (WHERE r.passed)::int AS passed
        FROM "QuizResult" r
        JOIN "Quiz" q ON q.id = r."quizId"
        JOIN "Lesson" l ON l.id = q."lessonId"
        JOIN "Module" m ON m.id = l."moduleId"
        JOIN "User" u ON u.id = r."studentId"
        WHERE r."tenantId" = ${tenantId} AND u."role" = 'STUDENT'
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
      where: { tenantId, isPublished: true, deletedAt: null },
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
      const enrolledStudents = enrollByCourse.get(c.id) ?? progress?.students ?? 0;
      const completedLessons = completedByCourse.get(c.id) ?? 0;
      const completionRate = (totalLessons > 0 && enrolledStudents > 0)
        ? Math.min(100, Math.round((completedLessons / (totalLessons * enrolledStudents)) * 100))
        : 0;
      return {
        id: c.id,
        title: c.title,
        price: Number(c.price),
        revenue: revenueByCourse.get(c.id) ?? 0,
        activeStudents: enrolledStudents,
        students: enrolledStudents,
        averageRating: Number(c.ratingAvg) || 0,
        ratingAvg: Number(c.ratingAvg) || 0,
        ratingCount: c.ratingCount ?? 0,
        completionRate,
        totalLessons,
        completedLessons,
        quizPassRate: q && q.total > 0 ? Math.round((q.passed / q.total) * 100) : null,
        quizAttempts: q?.total ?? 0,
      };
    });

    // Sort courses by revenue desc, then active students desc
    courses.sort((a, b) => (b.revenue - a.revenue) || (b.activeStudents - a.activeStudents));

    const topCourses = courses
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
        totalStudents,
        newStudentsThisMonth,
        totalCourses,
        activeEnrollments,
        totalRevenue: Number(totalRevenue._sum.amount || 0),
        approvedPayments,
        quizPassRate,
        pendingPayments: pendingCount,
        pendingRevenue: Number(pendingPayments._sum.amount || 0),
        lessonCompletions,
        totalWatchHours,
        totalWatchMinutes,
        academyTotalWatchedSeconds,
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
    if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowAdvancedAnalytics) {
      res.status(403).json({
        error: "ميزة إحصائيات المشاهدة وتفاعل الطلاب متاحة فقط في باقة ULTRA. يرجى ترقية باقتك للاستفادة منها.",
        code: "PLAN_UPGRADE_REQUIRED",
        requiredPlan: "ULTRA",
      });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);

    const course = await prisma.course.findFirst({
      where: { id: courseId, tenantId, deletedAt: null },
      include: {
        modules: {
          where: { deletedAt: null },
          orderBy: { order: "asc" },
          include: {
            lessons: {
              where: { deletedAt: null },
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
    const totalLessons = allLessons.length;

    const [enrolledStudentsCount, progressAgg, completedCount, distinctViewerResult] = await Promise.all([
      prisma.enrollment.count({
        where: { tenantId, courseId, status: "ACTIVE" },
      }),
      lessonIds.length > 0
        ? prisma.lessonProgress.aggregate({
            where: { tenantId, lessonId: { in: lessonIds } },
            _sum: { watchedSeconds: true },
          })
        : { _sum: { watchedSeconds: 0 } },
      lessonIds.length > 0
        ? prisma.lessonProgress.count({
            where: { tenantId, lessonId: { in: lessonIds }, completed: true },
          })
        : 0,
      lessonIds.length > 0
        ? prisma.$queryRaw<{ count: bigint | number }[]>`
            SELECT COUNT(DISTINCT "studentId") as count
            FROM "LessonProgress"
            WHERE "tenantId" = ${tenantId} AND "lessonId" IN (${Prisma.join(lessonIds)})
          `
        : Promise.resolve([{ count: 0 }]),
    ]);

    const courseTotalWatchedSeconds = progressAgg._sum.watchedSeconds || 0;
    const courseTotalCompletions = completedCount;
    const uniqueStudentsCount = Number(distinctViewerResult[0]?.count || 0);

    const avgWatchedSecondsPerStudent = uniqueStudentsCount > 0
      ? Math.round(courseTotalWatchedSeconds / uniqueStudentsCount)
      : 0;

    const possibleTotalCompletions = Math.max(1, (enrolledStudentsCount || uniqueStudentsCount || 1) * Math.max(1, totalLessons));
    const completionPercentage = Math.min(100, Math.round((courseTotalCompletions / possibleTotalCompletions) * 100));

    // Lesson-level analytics using efficient group queries
    const [lessonProgressGrouped, lessonCompletedGrouped] = await Promise.all([
      lessonIds.length > 0
        ? prisma.lessonProgress.groupBy({
            by: ["lessonId"],
            where: { tenantId, lessonId: { in: lessonIds } },
            _sum: { watchedSeconds: true },
            _max: { watchedSeconds: true },
            _count: { studentId: true },
          })
        : [],
      lessonIds.length > 0
        ? prisma.lessonProgress.groupBy({
            by: ["lessonId"],
            where: { tenantId, lessonId: { in: lessonIds }, completed: true },
            _count: { studentId: true },
          })
        : [],
    ]);

    const statsMap = new Map<string, { totalWatchedSeconds: number; maxWatchedSeconds: number; uniqueViewers: number; completedCount: number }>();
    const lessonDurationMap = new Map<string, number>();

    for (const g of lessonProgressGrouped) {
      const maxSec = g._max.watchedSeconds || 0;
      lessonDurationMap.set(g.lessonId, maxSec);
      statsMap.set(g.lessonId, {
        totalWatchedSeconds: g._sum.watchedSeconds || 0,
        maxWatchedSeconds: maxSec,
        uniqueViewers: g._count.studentId,
        completedCount: 0,
      });
    }
    for (const c of lessonCompletedGrouped) {
      const existing = statsMap.get(c.lessonId);
      if (existing) {
        existing.completedCount = c._count.studentId;
      }
    }

    const lessonsAnalytics = allLessons.map((l) => {
      const stats = statsMap.get(l.id) || { totalWatchedSeconds: 0, maxWatchedSeconds: 0, uniqueViewers: 0, completedCount: 0 };
      const viewersCount = stats.uniqueViewers;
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

    // Include every purchase scope and students who watched a preview. Query
    // users once so overlapping grants never duplicate a student or page count.
    const audienceWhere: Prisma.UserWhereInput = {
      tenantId, role: "STUDENT", deletedAt: null,
      OR: [
        { enrollments: { some: { tenantId, courseId, status: "ACTIVE" } } },
        { moduleEnrollments: { some: { tenantId, status: "ACTIVE", module: { courseId, deletedAt: null } } } },
        { lessonEnrollments: { some: { tenantId, status: "ACTIVE", lessonId: { in: lessonIds } } } },
        { lessonProgress: { some: { tenantId, lessonId: { in: lessonIds } } } },
      ],
    };
    const [audienceCount, audience] = await Promise.all([
      prisma.user.count({ where: audienceWhere }),
      prisma.user.findMany({
        where: audienceWhere, skip: offset, take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true, firstName: true, lastName: true, email: true, phone: true,
          avatarUrl: true, studentCode: true, createdAt: true,
          enrollments: { where: { tenantId, courseId, status: "ACTIVE" }, select: { createdAt: true } },
          moduleEnrollments: { where: { tenantId, status: "ACTIVE", module: { courseId, deletedAt: null } }, select: { createdAt: true } },
          lessonEnrollments: { where: { tenantId, status: "ACTIVE", lessonId: { in: lessonIds } }, select: { createdAt: true } },
        },
      }),
    ]);
    const paginatedEnrollments = audience.map(student => {
      const grants = [...student.enrollments, ...student.moduleEnrollments, ...student.lessonEnrollments];
      const enrolledAt = grants.length ? new Date(Math.min(...grants.map(g => g.createdAt.getTime()))) : null;
      return { student, studentId: student.id, createdAt: student.createdAt, enrolledAt, isEnrolled: grants.length > 0 };
    });

    const paginatedStudentIds = paginatedEnrollments.map((e) => e.studentId);
    const paginatedProgress = (paginatedStudentIds.length > 0 && lessonIds.length > 0)
      ? await prisma.lessonProgress.findMany({
          where: {
            tenantId,
            studentId: { in: paginatedStudentIds },
            lessonId: { in: lessonIds },
          },
          select: {
            studentId: true,
            lessonId: true,
            watchedSeconds: true,
            completed: true,
            updatedAt: true,
          },
        })
      : [];

    const studentWatchedMap = new Map<string, {
      watchedSeconds: number;
      completedLessonsCount: number;
      lessonProgressMap: Map<string, { watchedSeconds: number; completed: boolean }>;
      lastWatchedAt: Date;
    }>();

    for (const r of paginatedProgress) {
      if (!studentWatchedMap.has(r.studentId)) {
        studentWatchedMap.set(r.studentId, {
          watchedSeconds: 0,
          completedLessonsCount: 0,
          lessonProgressMap: new Map(),
          lastWatchedAt: r.updatedAt,
        });
      }
      const entry = studentWatchedMap.get(r.studentId)!;
      entry.watchedSeconds += r.watchedSeconds || 0;

      const lessonDur = lessonDurationMap.get(r.lessonId) || 0;
      // A video lesson is considered completed ONLY if the student watched to the end (within 15s or >= 99%)
      const reachedEnd = lessonDur > 30 ? ((lessonDur - r.watchedSeconds) <= 15 || r.watchedSeconds >= Math.floor(lessonDur * 0.99)) : true;
      const isCompleted = lessonDur > 30 ? reachedEnd : r.completed;

      entry.lessonProgressMap.set(r.lessonId, {
        watchedSeconds: r.watchedSeconds || 0,
        completed: isCompleted,
      });

      if (isCompleted) {
        entry.completedLessonsCount += 1;
      }
      if (r.updatedAt > entry.lastWatchedAt) entry.lastWatchedAt = r.updatedAt;
    }

    const students = paginatedEnrollments.map((e) => {
      const watchedData = studentWatchedMap.get(e.studentId);
      const completedCount = watchedData?.completedLessonsCount || 0;

      let progressPercent = 0;
      if (totalLessons > 0) {
        if (completedCount >= totalLessons) {
          progressPercent = 100;
        } else {
          // Calculate weighted progress across all lessons:
          // Completed lesson = 100%. In-progress lesson = (watchedSeconds / lessonDuration) * 100 (up to 99%).
          let totalScore = 0;
          for (const lId of lessonIds) {
            const lp = watchedData?.lessonProgressMap.get(lId);
            if (!lp) continue;
            if (lp.completed) {
              totalScore += 100;
            } else {
              const dur = lessonDurationMap.get(lId) || 0;
              if (dur > 0 && lp.watchedSeconds > 0) {
                totalScore += Math.min(99, Math.round((lp.watchedSeconds / dur) * 100));
              }
            }
          }
          progressPercent = Math.min(99, Math.round(totalScore / totalLessons));
        }
      }

      const fullName = `${e.student.firstName || ""} ${e.student.lastName || ""}`.trim() || e.student.email;

      return {
        id: e.student.id,
        name: fullName,
        email: e.student.email,
        phoneNumber: e.student.phone || "",
        avatarUrl: e.student.avatarUrl,
        studentCode: e.student.studentCode,
        isEnrolled: e.isEnrolled,
        enrolledAt: e.enrolledAt,
        totalWatchedSeconds: watchedData?.watchedSeconds || 0,
        totalWatchedMinutes: Math.round((watchedData?.watchedSeconds || 0) / 60),
        completedLessonsCount: completedCount,
        progressPercent,
        lastWatchedAt: watchedData?.lastWatchedAt || e.createdAt,
      };
    });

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
      pagination: paginationMeta(page, limit, audienceCount),
    });
  } catch (error) {
    next(error);
  }
};
