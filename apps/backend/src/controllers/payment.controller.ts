import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";

const prisma = new PrismaClient();

export const getTenantPaymentSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        vodafoneCashNumber: true,
        instaPayId: true,
        paymentInstructions: true,
      },
    });

    res.json({ settings: tenant });
  } catch (error) {
    next(error);
  }
};

export const updateTenantPaymentSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { vodafoneCashNumber, instaPayId, paymentInstructions } = req.body;

    const updatedTenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        vodafoneCashNumber: isNonEmptyString(vodafoneCashNumber) ? vodafoneCashNumber.trim() : null,
        instaPayId: isNonEmptyString(instaPayId) ? instaPayId.trim() : null,
        paymentInstructions: isNonEmptyString(paymentInstructions) ? paymentInstructions.trim() : null,
      },
      select: {
        vodafoneCashNumber: true,
        instaPayId: true,
        paymentInstructions: true,
      },
    });

    res.json({ message: "تم حفظ بيانات الدفع بنجاح", settings: updatedTenant });
  } catch (error) {
    next(error);
  }
};

export const submitPaymentReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId, amount, receiptImageUrl, senderPhone, paymentMethod } = req.body;
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;
    const parsedAmount = Number(amount);

    if (!tenantId || !studentId || !isNonEmptyString(courseId) || !Number.isFinite(parsedAmount)) {
      res.status(400).json({ error: "Course, amount, authentication, and tenant context are required" });
      return;
    }

    if (!isNonEmptyString(receiptImageUrl) || !receiptImageUrl.startsWith(`tenants/${tenantId}/receipts/`)) {
      res.status(400).json({ error: "A receipt object key generated for this tenant is required" });
      return;
    }

    const [studentUser, course] = await Promise.all([
      prisma.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { isSuspended: true },
      }),
      prisma.course.findFirst({
        where: { id: courseId, tenantId, isPublished: true },
        select: { id: true, price: true },
      }),
    ]);

    if (!studentUser || studentUser.isSuspended) {
      res.status(403).json({ error: "عذراً، حسابك غير مسموح له بإرسال تحويلات حالياً." });
      return;
    }

    if (!course) {
      res.status(404).json({ error: "Course not found for this tenant" });
      return;
    }

    if (Number(course.price) !== parsedAmount) {
      res.status(400).json({ error: "Receipt amount must match the course price" });
      return;
    }

    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId,
        courseId,
        amount: parsedAmount,
        receiptImageUrl: receiptImageUrl.trim(),
        senderPhone: isNonEmptyString(senderPhone) ? senderPhone.trim() : null,
        paymentMethod: isNonEmptyString(paymentMethod) ? paymentMethod.trim() : "VODAFONE_CASH",
        tenantId,
        status: "PENDING",
      },
    });

    res.status(201).json({ message: "Receipt submitted successfully", receipt });
  } catch (error) {
    next(error);
  }
};

export const approvePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const tenantId = getTenantId(req);

    if (!id || !tenantId) {
      res.status(400).json({ error: "Payment id and tenant context are required" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const receipt = await tx.paymentReceipt.findFirst({
        where: { id, tenantId, status: "PENDING" },
      });

      if (!receipt || !receipt.courseId) {
        throw new Error("Pending receipt not found or invalid course");
      }

      const course = await tx.course.findFirst({
        where: { id: receipt.courseId, tenantId },
        select: { id: true },
      });

      const student = await tx.user.findFirst({
        where: { id: receipt.studentId, tenantId, role: "STUDENT", isSuspended: false },
        select: { id: true },
      });

      if (!course || !student) {
        throw new Error("Receipt course or student does not belong to this tenant");
      }

      const updatedReceipt = await tx.paymentReceipt.update({
        where: { id: receipt.id },
        data: { status: "APPROVED" },
      });

      const enrollment = await tx.enrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: receipt.studentId,
            courseId: receipt.courseId,
          },
        },
        create: {
          studentId: receipt.studentId,
          courseId: receipt.courseId,
          tenantId: receipt.tenantId,
          status: "ACTIVE",
        },
        update: {
          status: "ACTIVE",
        },
      });

      return { updatedReceipt, enrollment };
    });

    res.json({ message: "Payment securely approved and student enrolled", data: result });
  } catch (error: any) {
    if (error.message === "Pending receipt not found or invalid course" || error.message === "Receipt course or student does not belong to this tenant") {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
};

export const getPendingPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);

    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const receipts = await prisma.paymentReceipt.findMany({
      where: { tenantId, status: "PENDING" },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
        course: { select: { id: true, title: true, price: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ receipts });
  } catch (error) {
    next(error);
  }
};

export const rejectPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const tenantId = getTenantId(req);

    if (!id || !tenantId) {
      res.status(400).json({ error: "Payment id and tenant context are required" });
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
