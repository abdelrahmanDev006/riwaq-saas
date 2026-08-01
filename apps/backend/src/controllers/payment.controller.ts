import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { validateReceiptImageKey } from "../utils/storage";
import { audit } from "../utils/audit";

export const PAYMENT_METHODS = ["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const isValidPaymentMethod = (value: unknown): value is PaymentMethod => {
  return typeof value === "string" && PAYMENT_METHODS.includes(value as PaymentMethod);
};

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

    if (
      (isNonEmptyString(vodafoneCashNumber) && !isWithinMaxLength(vodafoneCashNumber, LENGTH_LIMITS.phone)) ||
      (isNonEmptyString(instaPayId) && !isWithinMaxLength(instaPayId, LENGTH_LIMITS.email)) ||
      (isNonEmptyString(paymentInstructions) && !isWithinMaxLength(paymentInstructions, LENGTH_LIMITS.paymentInstructions))
    ) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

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

    audit("PAYMENT_SETTINGS_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId });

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

    if (paymentMethod !== undefined && !isValidPaymentMethod(paymentMethod)) {
      res.status(400).json({ error: "Invalid payment method." });
      return;
    }

    if (isNonEmptyString(senderPhone) && !isWithinMaxLength(senderPhone, LENGTH_LIMITS.senderPhone)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const receiptValidation = validateReceiptImageKey(receiptImageUrl, tenantId);
    if (!receiptValidation.valid) {
      res.status(400).json({ error: receiptValidation.error });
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

    // Prevent duplicate pending receipts with a serializable transaction. The
    // database-level isolation blocks the race where two concurrent submissions
    // both observe no pending receipt before inserting.
    const createReceipt = async () => {
      return await prisma.$transaction(async (tx) => {
        const existingPendingReceipt = await tx.paymentReceipt.findFirst({
          where: { studentId, courseId, tenantId, status: "PENDING" },
          select: { id: true },
        });
        if (existingPendingReceipt) {
          throw new Error("PENDING_RECEIPT_EXISTS");
        }

        return await tx.paymentReceipt.create({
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
      }, { isolationLevel: "Serializable" });
    };

    const existingEnrollment = await prisma.enrollment.findFirst({
      where: { studentId, courseId, tenantId, status: "ACTIVE" },
      select: { id: true },
    });
    if (existingEnrollment) {
      res.status(409).json({ error: "You are already enrolled in this course." });
      return;
    }

    let receipt: Awaited<ReturnType<typeof createReceipt>>;
    try {
      receipt = await createReceipt();
    } catch (error: any) {
      if (error?.code === "P2034" || error?.message === "PENDING_RECEIPT_EXISTS") {
        res.status(409).json({ error: "You already have a pending receipt for this course. Please wait for it to be reviewed." });
        return;
      }
      throw error;
    }

    audit("PAYMENT_RECEIPT_SUBMIT", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      receiptId: receipt.id,
      courseId,
      amount: parsedAmount,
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
        where: { id: receipt.courseId, tenantId, isPublished: true },
        select: { id: true },
      });

      const student = await tx.user.findFirst({
        where: { id: receipt.studentId, tenantId, role: "STUDENT", isSuspended: false },
        select: { id: true },
      });

      if (!student) {
        throw new Error("Receipt student does not belong to this tenant or is suspended");
      }

      if (!course) {
        throw new Error("Course is not published or does not belong to this tenant");
      }

      // Conditional update: only one concurrent PENDING -> APPROVED transition can win.
      const { count } = await tx.paymentReceipt.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "APPROVED" },
      });

      if (count === 0) {
        throw new Error("Pending receipt is no longer available");
      }

      const updatedReceipt = await tx.paymentReceipt.findUniqueOrThrow({
        where: { id },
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

    audit("PAYMENT_APPROVE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      receiptId: result.updatedReceipt.id,
      studentId: result.updatedReceipt.studentId,
      courseId: result.updatedReceipt.courseId,
      amount: Number(result.updatedReceipt.amount),
      enrollmentId: result.enrollment?.id ?? null,
    });

    res.json({ message: "Payment securely approved and student enrolled", data: result });
  } catch (error: any) {
    if (
      error.message === "Pending receipt not found or invalid course" ||
      error.message === "Receipt student does not belong to this tenant or is suspended" ||
      error.message === "Course is not published or does not belong to this tenant" ||
      error.message === "Pending receipt is no longer available"
    ) {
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

    const { page, limit, offset } = getPagination(req, 50, 100);

    const [receipts, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where: { tenantId, status: "PENDING" },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          course: { select: { id: true, title: true, price: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.paymentReceipt.count({ where: { tenantId, status: "PENDING" } }),
    ]);

    res.json({ receipts, meta: paginationMeta(page, limit, total) });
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

    // Atomic operation: verify ownership and mutate inside the same transaction.
    const updatedReceipt = await prisma.$transaction(async (tx) => {
      const receipt = await tx.paymentReceipt.findFirst({
        where: { id, tenantId, status: "PENDING" },
        select: { id: true },
      });
      if (!receipt) return null;

      // Conditional update: only transition if the receipt is still PENDING.
      const { count } = await tx.paymentReceipt.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "REJECTED" },
      });

      if (count === 0) return null;

      return tx.paymentReceipt.findUniqueOrThrow({ where: { id } });
    });

    if (!updatedReceipt) {
      res.status(404).json({ error: "Pending receipt not found" });
      return;
    }

    audit("PAYMENT_REJECT", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      receiptId: updatedReceipt.id,
      studentId: updatedReceipt.studentId,
      courseId: updatedReceipt.courseId,
    });

    res.json({ message: "Payment rejected", data: updatedReceipt });
  } catch (error) {
    next(error);
  }
};
