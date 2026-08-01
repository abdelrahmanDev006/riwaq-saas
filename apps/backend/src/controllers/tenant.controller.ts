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
      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      if (currentUser && isNonEmptyString(currentPassword)) {
        const match = await bcrypt.compare(currentPassword, currentUser.passwordHash);
        if (!match) {
          res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة." });
          return;
        }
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
