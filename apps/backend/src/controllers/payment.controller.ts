import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { validateReceiptImageKey } from "../utils/storage";
import { audit } from "../utils/audit";
import { notifyTeacherNewReceipt, notifyStudentEnrollmentApproved, notifyStudentEnrollmentRejected } from "../utils/email";
import { validateAndCalculateCoupon } from "../utils/coupon";
import { getPlanLimits } from "../config/plans";
import { getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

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
    const { courseId, amount, receiptImageUrl, senderPhone, paymentMethod, couponCode, idempotencyKey, referenceNumber } = req.body;
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;
    const parsedAmount = Number(amount);

    if (!tenantId || !studentId || !isNonEmptyString(courseId) || !Number.isFinite(parsedAmount)) {
      res.status(400).json({ error: "Course, amount, authentication, and tenant context are required" });
      return;
    }
    if (!isNonEmptyString(idempotencyKey)) {
      res.status(400).json({ error: "Idempotency key is required" });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (health.isFrozen) {
      res.status(403).json({
        error: "الأكاديمية متوقفة مؤقتاً ولا تستقبل طلبات اشتراك أو دفع حالياً. يرجى التواصل مع إدارة الأكاديمية.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
      });
      return;
    }

    // Scoped by studentId too: a client-supplied idempotency key must never
    // return another student's receipt data.
    const existingIdempotentReceipt = await prisma.paymentReceipt.findFirst({
      where: { idempotencyKey: idempotencyKey.trim(), tenantId, studentId }
    });
    if (existingIdempotentReceipt) {
      res.status(200).json({ message: "Receipt already submitted", receipt: existingIdempotentReceipt });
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

    if (isNonEmptyString(referenceNumber) && !isWithinMaxLength(referenceNumber, 100)) {
      res.status(400).json({ error: "Reference number exceeds the maximum allowed length." });
      return;
    }

    // Validation is optional if final price is 0 (auto-approve bypasses image)
    // but we check it later if finalAmount > 0
    let receiptValidation = null;
    if (receiptImageUrl) {
        receiptValidation = validateReceiptImageKey(receiptImageUrl, tenantId);
        if (!receiptValidation.valid) {
          res.status(400).json({ error: receiptValidation.error });
          return;
        }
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

    let finalAmount = Number(course.price);
    let appliedCouponId: string | null = null;

    if (couponCode && isNonEmptyString(couponCode)) {
      const validation = await validateAndCalculateCoupon(couponCode, tenantId, courseId, finalAmount);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }
      finalAmount = validation.finalAmount!;
      appliedCouponId = validation.coupon!.id;
    }

    if (Math.abs(finalAmount - parsedAmount) > 0.01) {
      res.status(400).json({ error: "Receipt amount does not match the discounted course price" });
      return;
    }
    
    if (finalAmount > 0 && !receiptImageUrl) {
      res.status(400).json({ error: "Receipt image is required for paid amounts" });
      return;
    }

    const existingEnrollment = await prisma.enrollment.findFirst({
      where: { studentId, courseId, tenantId, status: "ACTIVE" },
      select: { id: true },
    });
    if (existingEnrollment) {
      res.status(409).json({ error: "You are already enrolled in this course." });
      return;
    }

    if (finalAmount === 0) {
      // Auto approve if 100% discount
      try {
        const result = await prisma.$transaction(async (tx) => {
          if (appliedCouponId) {
            const updated = await tx.coupon.updateMany({
              where: { id: appliedCouponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
              data: { usedCount: { increment: 1 } },
            });
            if (updated.count === 0) {
              throw new Error("COUPON_EXHAUSTED");
            }
          }
          const receipt = await tx.paymentReceipt.create({
            data: {
              studentId,
              courseId,
              amount: 0,
              receiptImageUrl: "AUTO_APPROVED_COUPON",
              tenantId,
              status: "APPROVED",
              couponId: appliedCouponId,
              idempotencyKey: idempotencyKey.trim(),
              priceAtPurchase: course.price,
            }
          });
          
          await tx.enrollment.upsert({
            where: {
              studentId_courseId: { studentId, courseId },
            },
            create: {
              studentId,
              courseId,
              tenantId,
              status: "ACTIVE",
            },
            update: { status: "ACTIVE" },
          });

          return receipt;
        }, { isolationLevel: "Serializable" });

        audit("PAYMENT_RECEIPT_AUTO_APPROVE", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
          receiptId: result.id,
          courseId,
          amount: 0,
          couponId: appliedCouponId,
        });

        res.status(201).json({ message: "Auto-approved successfully", receipt: result });
        return;
      } catch (error: any) {
        if (error?.message === "COUPON_EXHAUSTED" || error?.code === "P2034") {
          res.status(400).json({ error: "Coupon usage limit reached." });
          return;
        }
        if (error?.code === "P2002") {
          res.status(409).json({ error: "This payment request was already submitted." });
          return;
        }
        throw error;
      }
    }

    // Prevent duplicate pending receipts with a serializable transaction.
    const createReceipt = async () => {
      return await prisma.$transaction(async (tx) => {
        const existingPendingReceipt = await tx.paymentReceipt.findFirst({
          where: { studentId, courseId, tenantId, status: "PENDING" },
          select: { id: true },
        });
        if (existingPendingReceipt) {
          throw new Error("PENDING_RECEIPT_EXISTS");
        }

        // SEC-02: Prevent receipt image reuse — the same S3 key must not
        // appear in any PENDING or APPROVED receipt within this tenant.
        const duplicateImage = await tx.paymentReceipt.findFirst({
          where: {
            tenantId,
            receiptImageUrl: receiptImageUrl.trim(),
            status: { in: ["PENDING", "APPROVED"] },
          },
          select: { id: true },
        });
        if (duplicateImage) {
          throw new Error("DUPLICATE_RECEIPT_IMAGE");
        }
        
        if (appliedCouponId) {
           const updated = await tx.coupon.updateMany({
             where: { id: appliedCouponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
             data: { usedCount: { increment: 1 } },
           });
           if (updated.count === 0) {
             throw new Error("COUPON_EXHAUSTED");
           }
        }

        return await tx.paymentReceipt.create({
          data: {
            studentId,
            courseId,
            amount: parsedAmount,
            receiptImageUrl: receiptImageUrl.trim(),
            senderPhone: isNonEmptyString(senderPhone) ? senderPhone.trim() : null,
            paymentMethod: isNonEmptyString(paymentMethod) ? paymentMethod.trim() : "VODAFONE_CASH",
            referenceNumber: isNonEmptyString(referenceNumber) ? referenceNumber.trim() : null,
            tenantId,
            status: "PENDING",
            couponId: appliedCouponId,
            idempotencyKey: idempotencyKey.trim(),
            priceAtPurchase: course.price,
          },
        });
      }, { isolationLevel: "Serializable" });
    };

    let receipt: Awaited<ReturnType<typeof createReceipt>>;
    try {
      receipt = await createReceipt();
    } catch (error: any) {
      if (error?.code === "P2034" || error?.message === "PENDING_RECEIPT_EXISTS") {
        res.status(409).json({ error: "You already have a pending receipt for this course. Please wait for it to be reviewed." });
        return;
      }
      if (error?.message === "DUPLICATE_RECEIPT_IMAGE") {
        res.status(409).json({ error: "هذا الإيصال مُستخدم بالفعل في عملية دفع أخرى. يرجى رفع إيصال جديد." });
        return;
      }
      if (error?.code === "P2002") {
        res.status(409).json({ error: "This payment request was already submitted from another device." });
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

    // Fire-and-forget: notify tenant admin of new receipt
    if (tenantId && typeof tenantId === "string") {
      Promise.all([
        prisma.tenant.findUnique({
          where: { id: tenantId },
          include: { users: { where: { role: "TENANT_ADMIN" }, select: { email: true }, take: 1 } },
        }),
        prisma.user.findUnique({ where: { id: studentId }, select: { firstName: true, lastName: true } }),
        prisma.course.findUnique({ where: { id: courseId }, select: { title: true } }),
      ]).then(([t, stu, crs]) => {
        if (t?.users[0]?.email && stu) {
          notifyTeacherNewReceipt(
            t.users[0].email, t.name,
            `${stu.firstName} ${stu.lastName}`.trim(),
            crs?.title || "دورة",
            parsedAmount
          );
        }
      }).catch(() => {});
    }
  } catch (error: any) {
    if (error?.message === "COUPON_EXHAUSTED") {
      res.status(400).json({ error: "Coupon usage limit reached." });
      return;
    }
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
        select: { id: true, price: true },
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
      
      if (receipt.priceAtPurchase && Number(course.price) !== Number(receipt.priceAtPurchase)) {
        throw new Error("سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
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

    // Notify student that enrollment was approved (fire-and-forget)
    if (result.enrollment && result.updatedReceipt) {
      const receipt = result.updatedReceipt as { studentId: string; courseId: string };
      Promise.all([
        prisma.user.findUnique({ where: { id: receipt.studentId }, select: { email: true } }),
        prisma.course.findUnique({ where: { id: receipt.courseId }, select: { title: true } }),
      ]).then(([u, c]) => {
        if (u?.email && c) notifyStudentEnrollmentApproved(u.email, "الأكاديمية", c.title);
      }).catch(() => {});
    }
  } catch (error: any) {
    if (
      error.message === "Pending receipt not found or invalid course" ||
      error.message === "Receipt student does not belong to this tenant or is suspended" ||
      error.message === "Course is not published or does not belong to this tenant" ||
      error.message === "Pending receipt is no longer available" ||
      error.message === "سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد."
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
          coupon: { select: { code: true, discountType: true, discountValue: true } },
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
        select: { id: true, couponId: true },
      });
      if (!receipt) return null;

      // Conditional update: only transition if the receipt is still PENDING.
      const { count } = await tx.paymentReceipt.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "REJECTED" },
      });

      if (count === 0) return null;

      // Restore the coupon use that was consumed at submission time.
      if (receipt.couponId) {
        await tx.coupon.updateMany({
          where: { id: receipt.couponId, tenantId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }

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

    // Notify student that enrollment was rejected (fire-and-forget)
    const rec = updatedReceipt as { studentId: string; courseId: string };
    Promise.all([
      prisma.user.findUnique({ where: { id: rec.studentId }, select: { email: true } }),
      prisma.course.findUnique({ where: { id: rec.courseId }, select: { title: true } }),
    ]).then(([u, c]) => {
      if (u?.email && c) notifyStudentEnrollmentRejected(u.email, "الأكاديمية", c.title);
    }).catch(() => {});
  } catch (error) {
    next(error);
  }
};

export const requestRefund = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const tenantId = getTenantId(req);
    const { reason } = req.body;
    const studentId = req.user?.id;

    if (!id || !tenantId || !studentId) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } });
    if (!tenant || !getPlanLimits(tenant.plan).allowRefunds) {
      res.status(403).json({
        error: "ميزة طلبات الاسترداد غير متاحة في الباقة الحالية لهذه الأكاديمية. تواصل مع إدارة الأكاديمية.",
      });
      return;
    }

    const receipt = await prisma.paymentReceipt.findFirst({
      where: { id, tenantId, studentId, status: "APPROVED" },
    });

    if (!receipt) {
      res.status(404).json({ error: "Approved receipt not found or doesn't belong to you" });
      return;
    }

    const existingRefund = await prisma.refundRequest.findUnique({
      where: { receiptId: id },
    });

    if (existingRefund) {
      res.status(409).json({ error: "Refund request already exists for this receipt" });
      return;
    }

    const refund = await prisma.refundRequest.create({
      data: {
        receiptId: id,
        tenantId,
        amount: receipt.amount,
        reason: isNonEmptyString(reason) ? reason.trim() : null,
      },
    });

    audit("REFUND_REQUEST", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      refundId: refund.id,
      receiptId: id,
      amount: Number(refund.amount),
    });

    res.status(201).json({ message: "Refund requested successfully", refund });
  } catch (error) {
    next(error);
  }
};

export const approveRefund = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const refundId = getParam(req, "id");
    const tenantId = getTenantId(req);

    if (!refundId || !tenantId) {
      res.status(400).json({ error: "Refund id and tenant context are required" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const refund = await tx.refundRequest.findFirst({
        where: { id: refundId, tenantId, status: "PENDING" },
        include: { receipt: true },
      });

      if (!refund) {
        throw new Error("Pending refund request not found");
      }

      await tx.refundRequest.update({
        where: { id: refundId },
        data: { status: "APPROVED" },
      });

      if (refund.receipt.courseId) {
        await tx.enrollment.updateMany({
          where: {
            studentId: refund.receipt.studentId,
            courseId: refund.receipt.courseId,
            tenantId,
          },
          data: { status: "SUSPENDED" }, // Suspend enrollment since they are refunded
        });
      }

      return refund;
    });

    audit("REFUND_APPROVE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      refundId: result.id,
      receiptId: result.receiptId,
      amount: Number(result.amount),
    });

    res.json({ message: "Refund approved and enrollment suspended", refund: result });
  } catch (error: any) {
    if (error.message === "Pending refund request not found") {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
};
