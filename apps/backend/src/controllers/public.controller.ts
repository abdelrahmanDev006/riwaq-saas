import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { getPagination, getParam, paginationMeta } from "../utils/request";
import { cacheGet, cacheSet } from "../utils/cache";

type CourseSort = "newest" | "price_asc" | "price_desc" | "rating";

const parseCourseSort = (raw: unknown): CourseSort => {
  switch (raw) {
    case "price_asc":
    case "price_desc":
    case "rating":
      return raw;
    default:
      return "newest";
  }
};

export const getPublicTenant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(getParam(req, "subdomain"));
    if (!subdomain || ["admin", "api", "www"].includes(subdomain)) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);
    const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    const sort = parseCourseSort(req.query.sort);
    const freeOnly = req.query.free === "1" || req.query.free === "true";

    const where = {
      isPublished: true,
      isArchived:false,
      ...(freeOnly ? { price: 0 } : {}),
      ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}),
    };

    const orderBy =
      sort === "price_asc"
        ? { price: "asc" as const }
        : sort === "price_desc"
          ? { price: "desc" as const }
          : sort === "rating"
            ? { ratingAvg: "desc" as const }
            : { createdAt: "desc" as const };

    const tenant = await prisma.tenant.findFirst({
      where: { subdomain, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        subdomain: true,
        metaTitle: true,
        metaDescription: true,
        users: {
          where: {
            role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] },
            isSuspended: false,
            deletedAt: null,
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
        courses: {
          where,
          orderBy,
          skip: offset,
          take: limit,
          select: {
            id: true,
            title: true,
            description: true,
            thumbnailUrl: true,
            price: true,
            createdAt: true,
            ratingAvg: true,
            ratingCount: true,
          },
        },
      },
    });

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const courses = tenant.courses.map(({ ratingAvg, ratingCount, ...rest }) => ({
      ...rest,
      avgRating: ratingCount > 0 ? Number(ratingAvg) : null,
      ratingCount,
    }));

    const totalCourses = await prisma.course.count({
      where: { tenantId: tenant.id, deletedAt: null, ...where },
    });

    const teacher = tenant.users?.[0] || null;

    res.json({
      tenant: {
        name: tenant.name,
        subdomain: tenant.subdomain,
        metaTitle: tenant.metaTitle,
        metaDescription: tenant.metaDescription,
        teacher: teacher
          ? {
              firstName: teacher.firstName,
              lastName: teacher.lastName,
              avatarUrl: teacher.avatarUrl,
            }
          : null,
        courses,
      },
      meta: {
        courses: {
          total: totalCourses,
          page,
          limit,
          totalPages: Math.ceil(totalCourses / limit),
        },
      },
      pagination: {
        page,
        limit,
        total: totalCourses,
        totalPages: Math.ceil(totalCourses / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(getParam(req, "subdomain"));
    const courseId = getParam(req, "courseId");

    if (!subdomain || !courseId || ["admin", "api", "www"].includes(subdomain)) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const tenant = await prisma.tenant.findFirst({
      where: { subdomain, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        subdomain: true,
        metaTitle: true,
        metaDescription: true,
        users: {
          where: {
            role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] },
            isSuspended: false,
            deletedAt: null,
          },
          select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    });

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const isStaff =
      !!req.user &&
      (req.user.role === "SUPER_ADMIN" ||
        ((req.user.role === "TENANT_ADMIN" || req.user.role === "INSTRUCTOR") &&
          req.user.tenantId === tenant.id));

    const isTenantStudent = req.user?.role === "STUDENT" && req.user.tenantId === tenant.id;
    const [existingCourseEntitlement, ownedModules] = isTenantStudent
      ? await Promise.all([
          prisma.enrollment.findFirst({ where: { studentId: req.user!.id, courseId, tenantId: tenant.id, status: "ACTIVE" }, select: { id: true } }),
          prisma.moduleEnrollment.findMany({ where: { studentId: req.user!.id, tenantId: tenant.id, status: "ACTIVE", module: { courseId } }, select: { moduleId: true } }),
        ])
      : [null, [] as Array<{ moduleId: string }>];
    const hasExistingAccess = Boolean(existingCourseEntitlement || ownedModules.length);
    const ownedModuleIds = ownedModules.map((row) => row.moduleId);

    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        tenantId: tenant.id,
        deletedAt: null,
        ...(isStaff || hasExistingAccess ? {} : { isPublished: true, isArchived: false }),
      },
      select: {
        id: true,
        title: true,
        description: true,
        metaTitle: true,
        metaDescription: true,
        thumbnailUrl: true,
        price: true,
        isPublished: true,
        ratingAvg: true,
        ratingCount: true,
        modules: {
          where: hasExistingAccess && !existingCourseEntitlement
            ? { OR: [{ deletedAt: null }, { id: { in: ownedModuleIds } }] }
            : { deletedAt: null },
          orderBy: { order: "asc" },
          select: {
            id: true,
            title: true,
            order: true,
            isIndependentlyPurchasable: true,
            price: true,
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: "asc" },
              select: {
                id: true,
                title: true,
                description: true,
                isFreePreview: true,
                price: true,
                isAvailableIndividually: true,
                order: true,
                quiz: {
                  select: { id: true, title: true },
                  where: { deletedAt: null },
                },
              },
            },
          },
        },
      },
    });

    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const { ratingAvg, ratingCount, ...courseRest } = course;
    const formattedCourse = {
      ...courseRest,
      avgRating: ratingCount > 0 ? Number(ratingAvg) : null,
      ratingCount,
    };

    res.json({
      tenant: {
        name: tenant.name,
        subdomain: tenant.subdomain,
        metaTitle: tenant.metaTitle,
        metaDescription: tenant.metaDescription,
        teacher: tenant.users[0] || null,
      },
      course: formattedCourse,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicCourseReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(getParam(req, "subdomain"));
    const courseId = getParam(req, "courseId");

    if (!subdomain || !courseId || ["admin", "api", "www"].includes(subdomain)) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const tenant = await prisma.tenant.findFirst({
      where: { subdomain, status: "ACTIVE" },
      select: {
        id: true,
      },
    });

    if (!tenant) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const isStaff =
      !!req.user &&
      (req.user.role === "SUPER_ADMIN" ||
        ((req.user.role === "TENANT_ADMIN" || req.user.role === "INSTRUCTOR") &&
          req.user.tenantId === tenant.id));

    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        tenantId: tenant.id,
        deletedAt: null,
        ...(isStaff ? {} : { isPublished: true,isArchived:false }),
      },
      select: {
        id: true,
        title: true,
        ratingAvg: true,
        ratingCount: true,
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            rating: true,
            comment: true,
            studentName: true,
            createdAt: true,
          },
        },
      },
    });

    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const reviews = course.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      studentName: r.studentName || "طالب أكاديمي",
      createdAt: r.createdAt,
    }));

    res.json({
      courseId: course.id,
      title: course.title,
      reviews,
      totalReviews: course.ratingCount,
      avgRating: course.ratingCount > 0 ? Number(course.ratingAvg) : 0,
    });
  } catch (error) {
    next(error);
  }
};

export const getTopRatedTeachers = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const cacheKey = "public:top-rated-teachers";
    const cached = cacheGet<{ teachers: unknown[] }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [tenants, studentCounts, reviewStats] = await Promise.all([
      prisma.tenant.findMany({
        where: {
          status: "ACTIVE",
          subdomain: { notIn: ["admin", "api", "www"] },
        },
        take: 50,
        select: {
          id: true,
          name: true,
          subdomain: true,
          createdAt: true,
          users: {
            where: {
              role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] },
              isSuspended: false,
            },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
          _count: {
            select: {
              courses: { where: { isPublished: true, isArchived:false, deletedAt: null } },
            },
          },
          courses: {
            where: { isPublished: true, isArchived:false, deletedAt: null },
            take: 3,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
            },
          },
        },
      }),
      // Count actual registered students per tenant (excluding deleted accounts)
      prisma.user.groupBy({
        by: ["tenantId"],
        where: { role: "STUDENT", tenantId: { not: null }, deletedAt: null },
        _count: { _all: true },
      }),
      // Aggregate review ratings directly from CourseReview per tenant
      // (catches reviews on unpublished courses too)
      prisma.courseReview.groupBy({
        by: ["tenantId"],
        _count: { _all: true },
        _avg: { rating: true },
      }),
    ]);

    // Build lookup maps for O(1) access
    const studentCountMap = new Map<string, number>();
    for (const s of studentCounts) {
      if (s.tenantId) studentCountMap.set(s.tenantId, s._count._all);
    }

    const reviewStatsMap = new Map<string, { count: number; avg: number | null }>();
    for (const r of reviewStats) {
      if (r.tenantId) reviewStatsMap.set(r.tenantId, { count: r._count._all, avg: r._avg.rating });
    }

    const teachersList = tenants.map((tenant) => {
      const teacher = tenant.users[0] || null;
      const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() : tenant.name;
      const totalCourses = tenant._count.courses;

      // Use actual registered student count (more accurate than enrollment count)
      const totalStudents = studentCountMap.get(tenant.id) ?? 0;

      // Use direct CourseReview aggregation for accurate ratings
      const reviewData = reviewStatsMap.get(tenant.id);
      const totalReviews = reviewData?.count ?? 0;
      const avgRating = reviewData && reviewData.count > 0
        ? Number((reviewData.avg ?? 0).toFixed(1))
        : null;

      const featuredCourses = tenant.courses.map((c) => c.title);

      return {
        tenantId: tenant.id,
        academyName: tenant.name,
        subdomain: tenant.subdomain,
        teacher: teacher
          ? {
              firstName: teacher.firstName,
              lastName: teacher.lastName,
              avatarUrl: teacher.avatarUrl,
            }
          : {
              firstName: tenant.name,
              lastName: "",
              avatarUrl: null,
            },
        teacherName,
        totalCourses,
        totalStudents,
        avgRating,
        totalReviews,
        featuredCourses,
      };
    });

    const ratingRank = (value: number | null): number => (value === null ? -1 : value);

    teachersList.sort((a, b) => {
      if (a.totalCourses > 0 && b.totalCourses === 0) return -1;
      if (a.totalCourses === 0 && b.totalCourses > 0) return 1;
      if (ratingRank(b.avgRating) !== ratingRank(a.avgRating)) return ratingRank(b.avgRating) - ratingRank(a.avgRating);
      if (b.totalStudents !== a.totalStudents) return b.totalStudents - a.totalStudents;
      return b.totalCourses - a.totalCourses;
    });

    const result = { teachers: teachersList.slice(0, 8) };
    cacheSet(cacheKey, result, 120_000);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const getPublicSitemapData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = typeof req.query.subdomain === "string" ? normalizeTenantSubdomain(req.query.subdomain) : "";
    const cacheKey = subdomain ? `public:sitemap-data:${subdomain}` : "public:sitemap-data";
    const cached = cacheGet<{ tenants: unknown[] }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const where = {
      status: "ACTIVE" as const,
      subdomain: subdomain ? subdomain : { notIn: ["admin", "api", "www"] },
    };

    const tenants = await prisma.tenant.findMany({
      where,
      select: {
        name: true,
        subdomain: true,
        updatedAt: true,
        courses: {
          where: { isPublished: true, isArchived:false, deletedAt: null },
          select: {
            id: true,
            title: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: subdomain ? 1 : 200,
    });

    const result = { tenants };
    cacheSet(cacheKey, result, 300_000); // 5 minutes
    res.json(result);
  } catch (error) {
    next(error);
  }
};

