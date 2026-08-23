import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, normalizeEmail, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";

const safeStudentSelect = {
  id: true,
  studentCode: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isSuspended: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const getTenantStudents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);
    const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
    const where = {
      tenantId,
      role: "STUDENT" as const,
      deletedAt: null,
      NOT: [
        { email: { startsWith: "deleted_" } },
        { lastName: { contains: "(حساب محذوف)" } },
      ],
      ...(q ? {
        OR: [
          { firstName: { contains: q, mode: "insensitive" as const } },
          { lastName: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
          { phone: { contains: q } },
          { studentCode: { contains: q, mode: "insensitive" as const } },
        ],
      } : {}),
    };

    const [students, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...safeStudentSelect,
          enrollments: {
            select: {
              id: true,
              status: true,
              course: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ students, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const toggleStudentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    // Atomic operation: verify ownership and mutate inside the same transaction.
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { id: true, isSuspended: true },
      });
      if (!student) return null;

      const newIsSuspended = !student.isSuspended;

      await tx.user.update({
        where: { id: student.id },
        data: { isSuspended: newIsSuspended },
      });
      await tx.enrollment.updateMany({
        where: { studentId, tenantId },
        data: { status: newIsSuspended ? "SUSPENDED" : "ACTIVE" },
      });

      return { newIsSuspended };
    });

    if (!result) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    audit("STUDENT_STATUS_TOGGLE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId,
      newIsSuspended: result.newIsSuspended,
    });

    res.json({ message: "Student status updated", isSuspended: result.newIsSuspended });
  } catch (error) {
    next(error);
  }
};

export const updateStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const { firstName, lastName } = req.body;
    const email = req.body.email !== undefined ? normalizeEmail(req.body.email) : undefined;
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    if ((firstName !== undefined && isNonEmptyString(firstName) && !isWithinMaxLength(firstName, LENGTH_LIMITS.firstName)) ||
        (lastName !== undefined && isNonEmptyString(lastName) && !isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) ||
        (email !== undefined && !isWithinMaxLength(email, LENGTH_LIMITS.email))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    if (req.body.email !== undefined && !email) {
      res.status(400).json({ error: "Valid email is required" });
      return;
    }

    if (email) {
      const duplicate = await prisma.user.findFirst({
        where: { email, tenantId, id: { not: studentId } },
        select: { id: true },
      });
      if (duplicate) {
        res.status(400).json({ error: "Email is already used by another student in this tenant" });
        return;
      }
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updated = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { id: true },
      });
      if (!student) return null;

      return tx.user.update({
        where: { id: student.id },
        data: {
          ...(isNonEmptyString(firstName) && { firstName: firstName.trim() }),
          ...(isNonEmptyString(lastName) && { lastName: lastName.trim() }),
          ...(email && { email }),
        },
        select: safeStudentSelect,
      });
    });

    if (!updated) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    audit("STUDENT_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId: updated.id,
      emailChanged: !!email,
    });

    res.json({ message: "Student updated successfully", student: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    // Use deleteMany for the user mutation as well so tenantId (and role) are part
    // of the mutation condition itself, preventing a race between read and delete.
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT", deletedAt: null },
        select: { id: true },
      });
      if (!student) return null;

      await tx.enrollment.updateMany({
        where: { studentId, tenantId },
        data: { status: "SUSPENDED" },
      });
      // Do not delete payment receipts or reviews to preserve financial and historical data.
      await tx.user.updateMany({
        where: { id: studentId, tenantId, role: "STUDENT" },
        data: { deletedAt: new Date(), isSuspended: true },
      });
      await tx.refreshToken.deleteMany({
        where: { userId: studentId },
      });

      return { deleted: true };
    });

    if (!result) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    audit("STUDENT_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId,
    });

    res.json({ message: "Student deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getMyRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!tenantId || !studentId) {
      res.status(403).json({ error: "Unauthorized" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 20, 50);

    const [requests, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where: {
          tenantId,
          studentId,
        },
        include: {
          course: {
            select: {
              title: true,
              thumbnailUrl: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.paymentReceipt.count({
        where: { tenantId, studentId },
      }),
    ]);

    res.json({ requests, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};
