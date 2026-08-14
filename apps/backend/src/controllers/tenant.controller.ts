import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import bcrypt from "bcrypt";
import { getPlanLimits } from "../config/plans";
import { isNonEmptyString } from "../utils/request";
import { audit } from "../utils/audit";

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
      prisma.user.count({ where: { tenantId, role: "STUDENT" } }),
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
        },
      }),
    ]);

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

    const { academyName, vodafoneCashNumber, instaPayId, paymentInstructions, firstName, lastName, phone, currentPassword, newPassword } = req.body;

    // Update User Profile
    const userUpdateData: any = {};
    if (isNonEmptyString(firstName)) userUpdateData.firstName = firstName.trim();
    if (isNonEmptyString(lastName)) userUpdateData.lastName = lastName.trim();
    if (phone !== undefined) userUpdateData.phone = phone ? phone.trim() : null;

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
      userUpdateData.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    // Update Tenant
    const tenantUpdateData: any = {};
    if (isNonEmptyString(academyName)) tenantUpdateData.name = academyName.trim();
    if (vodafoneCashNumber !== undefined) tenantUpdateData.vodafoneCashNumber = vodafoneCashNumber ? vodafoneCashNumber.trim() : null;
    if (instaPayId !== undefined) tenantUpdateData.instaPayId = instaPayId ? instaPayId.trim() : null;
    if (paymentInstructions !== undefined) tenantUpdateData.paymentInstructions = paymentInstructions ? paymentInstructions.trim() : null;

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

    audit("PAYMENT_SETTINGS_UPDATE", { req, actorId: userId, tenantId }, { academyName, vodafoneCashNumber });

    res.json({ message: "تم تحديث الإعدادات والبيانات بنجاح! 🎉" });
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

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalStudents, newStudentsThisMonth, totalCourses, activeEnrollments,
      totalRevenue, approvedPayments, quizPassRate,
      courseProgress, monthlyRevenue, topCourses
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
      // Top courses by revenue
      prisma.paymentReceipt.groupBy({
        by: ["courseId"],
        where: { tenantId, status: "APPROVED" },
        _sum: { amount: true },
        orderBy: { _sum: { amount: "desc" } },
        take: 5,
      }).then(async (groups) => {
        const ids = groups.map(g => g.courseId).filter((id): id is string => id !== null);
        const courses = await prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } });
        return groups.map(g => ({
          id: g.courseId,
          title: courses.find(c => c.id === g.courseId)?.title || "محذوف",
          revenue: Number(g._sum.amount || 0),
        }));
      }),
    ]);

    res.json({
      overview: {
        totalStudents, newStudentsThisMonth, totalCourses, activeEnrollments,
        totalRevenue: Number(totalRevenue._sum.amount || 0),
        approvedPayments, quizPassRate,
      },
      courseProgress,
      monthlyRevenue,
      topCourses,
    });
  } catch (error) {
    next(error);
  }
};
