import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { getParam, isNonEmptyString, normalizeEmail } from "../utils/request";
import { clearAdminAuthCookie, setAdminAuthCookie, setImpersonationCookie } from "../utils/authCookies";

const prisma = new PrismaClient();

export const enforceSuperAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (req.user?.role !== "SUPER_ADMIN") {
    res.status(403).json({ error: "Access Denied. Super Admin privileges required." });
    return;
  }
  next();
};

export const loginSuperAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = req.body.password;

    if (!email || !isNonEmptyString(password)) {
      res.status(400).json({ error: "الرجاء إدخال البريد الإلكتروني وكلمة المرور" });
      return;
    }

    let admin = await prisma.user.findFirst({
      where: { email, role: "SUPER_ADMIN" },
    });

    const bootstrapEmail = normalizeEmail(process.env.SUPER_ADMIN_EMAIL);
    const bootstrapPassword = process.env.SUPER_ADMIN_PASSWORD;
    const canBootstrap = process.env.ALLOW_SUPER_ADMIN_BOOTSTRAP === "true" && bootstrapEmail && bootstrapPassword;

    if (!admin && canBootstrap && email === bootstrapEmail && password === bootstrapPassword) {
      admin = await prisma.user.create({
        data: {
          email,
          passwordHash: await bcrypt.hash(password, 10),
          firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Platform",
          lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
          role: "SUPER_ADMIN",
        },
      });
    }

    if (!admin) {
      res.status(401).json({ error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير النظام" });
      return;
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير النظام" });
      return;
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, role: admin.role, tenantId: admin.tenantId },
      env.JWT_SECRET,
      { expiresIn: "7d", algorithm: "HS256" },
    );
    setAdminAuthCookie(res, token);

    res.json({
      message: "تم تسجيل الدخول كمدير للنظام بنجاح",
      user: {
        id: admin.id,
        email: admin.email,
        name: `${admin.firstName || ""} ${admin.lastName || ""}`.trim() || "مدير النظام",
        role: admin.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logoutSuperAdmin = async (_req: Request, res: Response): Promise<void> => {
  clearAdminAuthCookie(res);
  res.json({ message: "تم تسجيل خروج مدير النظام بنجاح" });
};

export const getPlatformMetrics = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      totalStudents,
      totalTeachers,
      totalCourses,
      totalLessons,
      approvedPayments,
      pendingReceiptsCount,
      recentTenants,
    ] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: "ACTIVE" } }),
      prisma.tenant.count({ where: { status: "SUSPENDED" } }),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.user.count({ where: { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } } }),
      prisma.course.count(),
      prisma.lesson.count(),
      prisma.paymentReceipt.aggregate({
        where: { status: "APPROVED" },
        _sum: { amount: true },
      }),
      prisma.paymentReceipt.count({ where: { status: "PENDING" } }),
      prisma.tenant.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          users: {
            where: { role: "TENANT_ADMIN" },
            select: { firstName: true, lastName: true, email: true },
          },
          _count: { select: { users: true, courses: true } },
        },
      }),
    ]);

    res.json({
      metrics: {
        totalTenants,
        activeTenants,
        suspendedTenants,
        totalStudents,
        totalTeachers,
        totalCourses,
        totalLessons,
        totalRevenue: approvedPayments._sum.amount || 0,
        pendingReceiptsCount,
        recentTenants,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllTenants = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        users: {
          where: { role: "TENANT_ADMIN" },
          select: { firstName: true, lastName: true, email: true, phone: true },
        },
        _count: { select: { users: true, courses: true } },
      },
    });

    res.json({ tenants });
  } catch (error) {
    next(error);
  }
};

export const createTenantByAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, subdomain, teacherName, teacherEmail, teacherPassword, teacherPhone } = req.body;
    const cleanSubdomain = normalizeTenantSubdomain(typeof subdomain === "string" ? subdomain : undefined);
    const email = normalizeEmail(teacherEmail);

    if (!isNonEmptyString(name) || !cleanSubdomain || !email || !isNonEmptyString(teacherPassword)) {
      res.status(400).json({ error: "جميع الحقول متطلبة ويجب أن يكون النطاق الفرعي والبريد صالحين" });
      return;
    }

    if (teacherPassword.length < 8) {
      res.status(400).json({ error: "كلمة مرور المعلم يجب ألا تقل عن 8 أحرف" });
      return;
    }

    const existingTenant = await prisma.tenant.findUnique({ where: { subdomain: cleanSubdomain } });
    if (existingTenant) {
      res.status(400).json({ error: "النطاق الفرعي (Subdomain) مستخدم بالفعل لأكاديمية أخرى" });
      return;
    }

    const existingUser = await prisma.user.findFirst({ where: { email } });
    if (existingUser) {
      res.status(400).json({ error: "البريد الإلكتروني للمعلم مستخدم بالفعل" });
      return;
    }

    const hashedPassword = await bcrypt.hash(teacherPassword, 10);
    const [firstName, ...lastNameParts] = (isNonEmptyString(teacherName) ? teacherName : "المعلم").trim().split(" ");
    const lastName = lastNameParts.join(" ");

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: name.trim(),
          subdomain: cleanSubdomain,
          status: "ACTIVE",
          plan: "PRO",
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash: hashedPassword,
          firstName,
          lastName,
          phone: isNonEmptyString(teacherPhone) ? teacherPhone.trim() : null,
          role: "TENANT_ADMIN",
          tenantId: tenant.id,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
          tenantId: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return { tenant, user };
    });

    res.status(201).json({ message: "تم إنشاء الأكاديمية وحساب المعلم بنجاح", ...result });
  } catch (error) {
    next(error);
  }
};

export const toggleTenantStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { status } = req.body;

    if (!id || (status !== "ACTIVE" && status !== "SUSPENDED")) {
      res.status(400).json({ error: "Invalid tenant id or status provided." });
      return;
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: { status },
    });

    res.json({ message: `Academy successfully marked as ${status}`, tenant });
  } catch (error) {
    next(error);
  }
};

export const updateTenantPlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { plan } = req.body;

    const validPlans = ["FREE", "BASIC", "PRO", "ENTERPRISE"];
    if (!id || !validPlans.includes(plan)) {
      res.status(400).json({ error: "Invalid tenant id or plan provided." });
      return;
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: { plan },
    });

    res.json({ message: `تم تحديث باقة الأكاديمية بنجاح إلى ${plan}`, tenant });
  } catch (error) {
    next(error);
  }
};

export const deleteTenantByAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    if (!id) {
      res.status(400).json({ error: "Tenant id is required" });
      return;
    }

    const tenant = await prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      res.status(404).json({ error: "الأكاديمية غير موجودة" });
      return;
    }

    await prisma.$transaction([
      prisma.enrollment.deleteMany({ where: { course: { tenantId: id } } }),
      prisma.courseReview.deleteMany({ where: { course: { tenantId: id } } }),
      prisma.paymentReceipt.deleteMany({ where: { tenantId: id } }),
      prisma.lesson.deleteMany({ where: { module: { course: { tenantId: id } } } }),
      prisma.module.deleteMany({ where: { course: { tenantId: id } } }),
      prisma.course.deleteMany({ where: { tenantId: id } }),
      prisma.user.deleteMany({ where: { tenantId: id } }),
      prisma.tenant.delete({ where: { id } }),
    ]);

    res.json({ message: "تم حذف الأكاديمية وكافة بياناتها بنجاح" });
  } catch (error) {
    next(error);
  }
};

export const impersonateTeacher = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    if (!id) {
      res.status(400).json({ error: "Tenant id is required" });
      return;
    }

    const [tenant, teacher] = await Promise.all([
      prisma.tenant.findUnique({ where: { id }, select: { subdomain: true } }),
      prisma.user.findFirst({
        where: { tenantId: id, role: "TENANT_ADMIN" },
        select: { id: true, email: true, firstName: true, lastName: true, role: true, tenantId: true },
      }),
    ]);

    if (!teacher || !tenant) {
      res.status(404).json({ error: "لم يتم العثور على المعلم صاحب الأكاديمية" });
      return;
    }

    const token = jwt.sign(
      { id: teacher.id, email: teacher.email, role: teacher.role, tenantId: teacher.tenantId },
      env.JWT_SECRET,
      { expiresIn: "1d", algorithm: "HS256" },
    );
    setImpersonationCookie(res, token);

    res.json({
      message: "تم إنشاء التوكن والدخول لحساب المعلم بنجاح",
      user: {
        id: teacher.id,
        email: teacher.email,
        name: `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم",
        role: teacher.role,
        tenantId: teacher.tenantId,
      },
      subdomain: tenant.subdomain,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllPlatformPayments = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const receipts = await prisma.paymentReceipt.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        course: { select: { id: true, title: true, price: true } },
        tenant: { select: { id: true, name: true, subdomain: true } },
      },
    });

    res.json({ receipts });
  } catch (error) {
    next(error);
  }
};

export const updatePlatformPaymentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { status } = req.body;

    if (!id || (status !== "APPROVED" && status !== "REJECTED")) {
      res.status(400).json({ error: "الحالة غير صالحة" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const receipt = await tx.paymentReceipt.update({
        where: { id },
        data: { status },
      });

      if (status !== "APPROVED" || !receipt.courseId) {
        return { receipt, enrollment: null };
      }

      const enrollment = await tx.enrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: receipt.studentId,
            courseId: receipt.courseId,
          },
        },
        update: { status: "ACTIVE" },
        create: {
          studentId: receipt.studentId,
          courseId: receipt.courseId,
          tenantId: receipt.tenantId,
          status: "ACTIVE",
        },
      });

      return { receipt, enrollment };
    });

    res.json({
      message: `تم تحديث حالة التحويل إلى ${status === "APPROVED" ? "مقبول" : "مرفوض"}`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};
