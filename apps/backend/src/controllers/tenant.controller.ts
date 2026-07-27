import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { getPlanLimits } from "../config/plans";

const prisma = new PrismaClient();

export const getTenantStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const [tenant, totalStudents, totalCourses, revenueAggregation] = await Promise.all([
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
    ]);

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const totalRevenue = revenueAggregation._sum.amount ? Number(revenueAggregation._sum.amount) : 0;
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
