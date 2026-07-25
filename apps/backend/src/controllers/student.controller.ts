import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";

const prisma = new PrismaClient();

export const getTenantStudents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = req.tenant?.id;
    
    if (req.user?.role !== "TENANT_ADMIN" && req.user?.role !== "INSTRUCTOR") {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }

    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    // Fetch all active enrollments for this tenant
    const enrollments = await prisma.enrollment.findMany({
      where: { tenantId },
      include: {
        student: { select: { id: true, name: true, email: true, createdAt: true } },
        course: { select: { id: true, title: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    res.json({ students: enrollments });
  } catch (error) {
    next(error);
  }
};
