import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { getPagination, getParam, paginationMeta } from "../utils/request";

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
      where: { tenantId: tenant.id, ...where },
    });

    const teacher = tenant.users?.[0] || null;

    res.json({
      tenant: {
        name: tenant.name,
        subdomain: tenant.subdomain,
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
        courses: {
          where: { id: courseId, isPublished: true },
          select: {
            id: true,
            title: true,
            description: true,
            thumbnailUrl: true,
            price: true,
            modules: {
              orderBy: { order: "asc" },
              select: {
                id: true,
                title: true,
                order: true,
                lessons: {
                  orderBy: { order: "asc" },
                  select: {
                    id: true,
                    title: true,
                    description: true,
                    isFreePreview: true,
                    order: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!tenant || tenant.courses.length === 0) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const [course] = tenant.courses;
    res.json({
      tenant: {
        name: tenant.name,
        subdomain: tenant.subdomain,
      },
      course,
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
        courses: {
          where: { id: courseId, isPublished: true },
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
        },
      },
    });

    if (!tenant || tenant.courses.length === 0) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const [course] = tenant.courses;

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

export const getPublicSitemapData = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenants = await prisma.tenant.findMany({
      where: {
        status: "ACTIVE",
        subdomain: { notIn: ["admin", "api", "www"] },
      },
      select: {
        name: true,
        subdomain: true,
        updatedAt: true,
        courses: {
          where: { isPublished: true },
          select: {
            id: true,
            title: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    res.json({ tenants });
  } catch (error) {
    next(error);
  }
};
