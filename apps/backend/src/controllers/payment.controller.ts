import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";

const prisma = new PrismaClient();

export const submitPaymentReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId, amount, receiptImageUrl } = req.body;
    const tenantId = req.tenant?.id;
    const studentId = req.user?.id;

    if (!tenantId || !studentId) {
       res.status(403).json({ error: "Missing authentication or tenant context" });
       return;
    }

    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId,
        courseId,
        amount,
        receiptImageUrl,
        tenantId, // Strict Tenant Isolation Enforcement
        status: "PENDING",
      }
    });

    res.status(201).json({ message: "Receipt submitted successfully", receipt });
  } catch (error) {
    next(error);
  }
};

export const approvePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const tenantId = req.tenant?.id;
    
    // Strict RBAC: Only Instructors or Admins can approve receipts
    if (req.user?.role !== "TENANT_ADMIN" && req.user?.role !== "INSTRUCTOR") {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }

    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    // CRITICAL: Atomic Transaction to guarantee Enrollment Data Integrity
    const result = await prisma.$transaction(async (tx) => {
      // 1. Find the receipt strictly within the current Tenant
      const receipt = await tx.paymentReceipt.findFirst({
        where: { id, tenantId, status: "PENDING" },
      });

      if (!receipt || !receipt.courseId) {
        throw new Error("Pending receipt not found or invalid course");
      }

      // 2. Mark the receipt as APPROVED
      const updatedReceipt = await tx.paymentReceipt.update({
        where: { id: receipt.id },
        data: { status: "APPROVED" },
      });

      // 3. Atomically create the active Course Enrollment for the Student
      const enrollment = await tx.enrollment.create({
        data: {
          studentId: receipt.studentId,
          courseId: receipt.courseId,
          tenantId: receipt.tenantId,
          status: "ACTIVE",
        },
      });

      return { updatedReceipt, enrollment };
    });

    res.json({ message: "Payment securely approved and student enrolled", data: result });
  } catch (error: any) {
    if (error.message === "Pending receipt not found or invalid course") {
       res.status(404).json({ error: error.message });
       return;
    }
    next(error);
  }
};

export const getPendingPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    const receipts = await prisma.paymentReceipt.findMany({
      where: { tenantId, status: "PENDING" },
      include: {
        student: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, price: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    res.json({ receipts });
  } catch (error) {
    next(error);
  }
};

export const rejectPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const tenantId = req.tenant?.id;
    
    // Strict RBAC: Only Instructors or Admins can reject receipts
    if (req.user?.role !== "TENANT_ADMIN" && req.user?.role !== "INSTRUCTOR") {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }

    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const receipt = await prisma.paymentReceipt.findFirst({
      where: { id, tenantId, status: "PENDING" },
    });

    if (!receipt) {
      res.status(404).json({ error: "Pending receipt not found" });
      return;
    }

    const updatedReceipt = await prisma.paymentReceipt.update({
      where: { id: receipt.id },
      data: { status: "REJECTED" },
    });

    res.json({ message: "Payment rejected", data: updatedReceipt });
  } catch (error) {
    next(error);
  }
};
