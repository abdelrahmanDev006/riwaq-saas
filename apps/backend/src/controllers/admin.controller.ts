import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";

const prisma = new PrismaClient();

// Middleware to ruthlessly enforce Super Admin permissions globally
export const enforceSuperAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (req.user?.role !== "SUPER_ADMIN") {
    res.status(403).json({ error: "Access Denied. Super Admin privileges required to view platform data." });
    return;
  }
  next();
};

export const getPlatformMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const totalTenants = await prisma.tenant.count();
    const activeTenants = await prisma.tenant.count({ where: { status: "ACTIVE" } });
    
    // Total Enrolled Students across the entire SaaS platform
    const totalStudents = await prisma.user.count({ where: { role: "STUDENT" } });
    
    // Total SaaS Revenue (sum of all APPROVED payments)
    const approvedPayments = await prisma.paymentReceipt.aggregate({
      where: { status: "APPROVED" },
      _sum: { amount: true }
    });

    res.json({
      metrics: {
        totalTenants,
        activeTenants,
        totalStudents,
        totalRevenue: approvedPayments._sum.amount || 0
      }
    });
  } catch (error) { next(error); }
};

export const getAllTenants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Fetch all academies with vital analytics counts
    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { users: true, courses: true } }
      }
    });
    res.json({ tenants });
  } catch (error) { next(error); }
};

export const toggleTenantStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body; // "ACTIVE" or "SUSPENDED"

    if (status !== "ACTIVE" && status !== "SUSPENDED") {
      res.status(400).json({ error: "Invalid status provided." }); return;
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: { status }
    });

    res.json({ message: `Academy successfully marked as ${status}`, tenant });
  } catch (error) { next(error); }
};
