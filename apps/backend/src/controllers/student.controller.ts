import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString, normalizeEmail } from "../utils/request";

const prisma = new PrismaClient();

const safeStudentSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isSuspended: true,
  tenantId: true,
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

    const students = await prisma.user.findMany({
      where: {
        tenantId,
        role: "STUDENT",
        NOT: [
          { email: { startsWith: "deleted_" } },
          { lastName: { contains: "(حساب محذوف)" } },
        ],
      },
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
    });

    res.json({ students });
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

    const student = await prisma.user.findFirst({
      where: { id: studentId, tenantId, role: "STUDENT" },
      select: { id: true, isSuspended: true },
    });

    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    const newIsSuspended = !student.isSuspended;

    await prisma.$transaction([
      prisma.user.update({
        where: { id: studentId },
        data: { isSuspended: newIsSuspended },
      }),
      prisma.enrollment.updateMany({
        where: { studentId, tenantId },
        data: { status: newIsSuspended ? "SUSPENDED" : "ACTIVE" },
      }),
    ]);

    res.json({ message: "Student status updated", isSuspended: newIsSuspended });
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

    if (req.body.email !== undefined && !email) {
      res.status(400).json({ error: "Valid email is required" });
      return;
    }

    const student = await prisma.user.findFirst({ where: { id: studentId, tenantId, role: "STUDENT" } });
    if (!student) {
      res.status(404).json({ error: "Student not found" });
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

    const updated = await prisma.user.update({
      where: { id: studentId },
      data: {
        ...(isNonEmptyString(firstName) && { firstName: firstName.trim() }),
        ...(isNonEmptyString(lastName) && { lastName: lastName.trim() }),
        ...(email && { email }),
      },
      select: safeStudentSelect,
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

    const student = await prisma.user.findFirst({
      where: { id: studentId, tenantId, role: "STUDENT" },
      select: { id: true },
    });
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    await prisma.$transaction([
      prisma.enrollment.deleteMany({ where: { studentId, tenantId } }),
      prisma.paymentReceipt.deleteMany({ where: { studentId, tenantId } }),
      prisma.courseReview.deleteMany({ where: { studentId, tenantId } }),
      prisma.user.delete({ where: { id: studentId } }),
    ]);

    res.json({ message: "Student deleted successfully" });
  } catch (error) {
    next(error);
  }
};
