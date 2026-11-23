import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString, isWithinMaxLength, normalizeEmail, LENGTH_LIMITS } from "../utils/request";
import { audit } from "../utils/audit";
import { cacheDelete } from "../utils/cache";

const BCRYPT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;
const INSTRUCTOR_PLAN_GATE = "إدارة فريق المعلمين والمحاضرين متاحة ابتداءً من الباقة الأساسية (BASIC). يرجى ترقية باقتك للاستفادة من الميزة.";

export const VALID_INSTRUCTOR_PERMISSIONS = [
  "manage_courses",
  "manage_quizzes",
  "manage_payments",
  "view_students",
  "manage_coupons",
  "manage_support",
];

export const assertInstructorsAllowed = async (tenantId: string): Promise<boolean> => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { plan: true },
  });
  return !!tenant && (await getTenantEntitlements(tenantId)).limits.allowInstructors;
};

export const getTenantInstructors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(400).json({ error: "Tenant context is required." });
      return;
    }

    const searchQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";

    const where: any = {
      tenantId,
      role: "INSTRUCTOR",
      deletedAt: null,
    };

    if (searchQuery) {
      where.OR = [
        { firstName: { contains: searchQuery, mode: "insensitive" } },
        { lastName: { contains: searchQuery, mode: "insensitive" } },
        { email: { contains: searchQuery, mode: "insensitive" } },
        { phone: { contains: searchQuery, mode: "insensitive" } },
      ];
    }

    const instructors = await prisma.user.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        permissions: true,
        isSuspended: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const isAllowed = await assertInstructorsAllowed(tenantId);

    res.json({
      instructors,
      total: instructors.length,
      isAllowed,
    });
  } catch (error) {
    next(error);
  }
};

export const createTenantInstructor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(400).json({ error: "Tenant context is required." });
      return;
    }

    const isAllowed = await assertInstructorsAllowed(tenantId);
    if (!isAllowed) {
      res.status(403).json({
        error: INSTRUCTOR_PLAN_GATE,
        code: "FEATURE_LOCKED",
        requiredPlan: "BASIC",
      });
      return;
    }

    const { firstName, lastName, email, password, phone, permissions } = req.body;

    if (!isNonEmptyString(firstName) || !isNonEmptyString(lastName) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
      res.status(400).json({ error: "الاسم الأول، واسم العائلة، والبريد الإلكتروني، وكلمة المرور مطلوبة." });
      return;
    }

    if (!isWithinMaxLength(firstName, LENGTH_LIMITS.firstName) || !isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) {
      res.status(400).json({ error: "الاسم يتجاوز الحد الأقصى للطول المسموح به." });
      return;
    }

    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !cleanEmail.includes("@")) {
      res.status(400).json({ error: "البريد الإلكتروني غير صالح." });
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف.` });
      return;
    }

    if (phone && !isWithinMaxLength(phone, LENGTH_LIMITS.phone)) {
      res.status(400).json({ error: "رقم الهاتف يتجاوز الحد الأقصى للطول." });
      return;
    }

    // Check email uniqueness within tenant
    const existing = await prisma.user.findFirst({
      where: { email: cleanEmail, tenantId, deletedAt: null },
    });

    if (existing) {
      res.status(400).json({ error: "البريد الإلكتروني مسجل بالفعل في هذه الأكاديمية." });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Filter valid permissions or default to all permissions if not provided
    const validPermissions = Array.isArray(permissions)
      ? permissions.filter((p: string) => VALID_INSTRUCTOR_PERMISSIONS.includes(p))
      : VALID_INSTRUCTOR_PERMISSIONS.filter(permission => permission !== "manage_support");

    const instructor = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone ? phone.trim() : null,
        role: "INSTRUCTOR",
        permissions: validPermissions,
        tenantId,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        permissions: true,
        isSuspended: true,
        createdAt: true,
      },
    });

    audit("INSTRUCTOR_CREATE", {
      req,
      actorId: req.user?.id || "unknown",
      actorRole: req.user?.role || "unknown",
      tenantId,
    }, {
      instructorId: instructor.id,
      instructorEmail: instructor.email,
      permissions: validPermissions,
    });

    res.status(201).json({
      message: "تم إضافة المحاضر بنجاح.",
      instructor,
    });
  } catch (error) {
    next(error);
  }
};

export const updateTenantInstructor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const instructorId = getParam(req, "id");

    if (!tenantId || !instructorId) {
      res.status(400).json({ error: "Tenant context and instructor ID are required." });
      return;
    }

    const instructor = await prisma.user.findFirst({
      where: { id: instructorId, tenantId, role: "INSTRUCTOR", deletedAt: null },
    });

    if (!instructor) {
      res.status(404).json({ error: "المحاضر غير موجود." });
      return;
    }

    const { firstName, lastName, phone, isSuspended, password, permissions } = req.body;

    const dataToUpdate: any = {};

    if (firstName !== undefined) {
      if (!isNonEmptyString(firstName) || !isWithinMaxLength(firstName, LENGTH_LIMITS.firstName)) {
        res.status(400).json({ error: "الاسم الأول غير صالح." });
        return;
      }
      dataToUpdate.firstName = firstName.trim();
    }

    if (lastName !== undefined) {
      if (!isNonEmptyString(lastName) || !isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) {
        res.status(400).json({ error: "اسم العائلة غير صالح." });
        return;
      }
      dataToUpdate.lastName = lastName.trim();
    }

    if (phone !== undefined) {
      if (phone && !isWithinMaxLength(phone, LENGTH_LIMITS.phone)) {
        res.status(400).json({ error: "رقم الهاتف غير صالح." });
        return;
      }
      dataToUpdate.phone = phone ? phone.trim() : null;
    }

    if (Array.isArray(permissions)) {
      dataToUpdate.permissions = permissions.filter((p: string) => VALID_INSTRUCTOR_PERMISSIONS.includes(p));
    }

    if (typeof isSuspended === "boolean") {
      dataToUpdate.isSuspended = isSuspended;
      if (isSuspended) {
        // Revoke active sessions if suspended
        await prisma.refreshToken.deleteMany({ where: { userId: instructorId } });
      }
    }

    if (isNonEmptyString(password)) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        res.status(400).json({ error: `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف.` });
        return;
      }
      dataToUpdate.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      // Revoke sessions upon password reset
      await prisma.refreshToken.deleteMany({ where: { userId: instructorId } });
    }

    const updated = await prisma.user.update({
      where: { id: instructorId },
      data: dataToUpdate,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        permissions: true,
        isSuspended: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    cacheDelete(`user:${instructorId}`);

    audit("INSTRUCTOR_UPDATE", {
      req,
      actorId: req.user?.id || "unknown",
      actorRole: req.user?.role || "unknown",
      tenantId,
    }, {
      instructorId,
      updatedFields: Object.keys(dataToUpdate),
    });

    res.json({
      message: "تم تحديث بيانات المحاضر بنجاح.",
      instructor: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteTenantInstructor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const instructorId = getParam(req, "id");

    if (!tenantId || !instructorId) {
      res.status(400).json({ error: "Tenant context and instructor ID are required." });
      return;
    }

    const instructor = await prisma.user.findFirst({
      where: { id: instructorId, tenantId, role: "INSTRUCTOR", deletedAt: null },
    });

    if (!instructor) {
      res.status(404).json({ error: "المحاضر غير موجود." });
      return;
    }

    // Soft delete & revoke sessions
    await prisma.user.update({
      where: { id: instructorId },
      data: {
        deletedAt: new Date(),
        isSuspended: true,
      },
    });

    await prisma.refreshToken.deleteMany({
      where: { userId: instructorId },
    });

    cacheDelete(`user:${instructorId}`);

    audit("INSTRUCTOR_DELETE", {
      req,
      actorId: req.user?.id || "unknown",
      actorRole: req.user?.role || "unknown",
      tenantId,
    }, {
      instructorId,
    });

    res.json({ message: "تم حذف المحاضر بنجاح." });
  } catch (error) {
    next(error);
  }
};
