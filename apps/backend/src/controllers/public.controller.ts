import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { getParam } from "../utils/request";

const prisma = new PrismaClient();

export const getPublicTenant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(getParam(req, "subdomain"));
    if (!subdomain || ["admin", "api", "www"].includes(subdomain)) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const tenant = await prisma.tenant.findFirst({
      where: { subdomain, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        subdomain: true,
        courses: {
          where: { isPublished: true },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            description: true,
            thumbnailUrl: true,
            price: true,
            createdAt: true,
          },
        },
      },
    });

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    res.json({ tenant });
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
        id: tenant.id,
        name: tenant.name,
        subdomain: tenant.subdomain,
      },
      course,
    });
  } catch (error) {
    next(error);
  }
};
