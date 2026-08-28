import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { validateReceiptImageKey } from "../utils/storage";
import { audit } from "../utils/audit";
import { notifyTeacherNewReceipt, notifyStudentEnrollmentApproved, notifyStudentEnrollmentRejected } from "../utils/email";
import { validateAndCalculateCoupon } from "../utils/coupon";
import { getPlanLimits } from "../config/plans";
import { getTenantSubscriptionHealth } from "../utils/subscriptionHealth";
import {
  createPaymobCheckoutSession,
  getPaymobCredentials,
  verifyPaymobHmac,
} from "../utils/paymob.service";
import { logger } from "../utils/logger";

export const PAYMENT_METHODS = ["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER", "PAYMOB"] as const;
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

    const isStaff = req.user?.role === "TENANT_ADMIN" || req.user?.role === "SUPER_ADMIN";

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        vodafoneCashNumber: true,
        instaPayId: true,
        paymentInstructions: true,
        paymobEnabled: true,
        ...(isStaff
          ? {
              paymobApiKey: true,
              paymobSecretKey: true,
              paymobPublicKey: true,
              paymobCardIntegrationId: true,
              paymobWalletIntegrationId: true,
              paymobHmacSecret: true,
            }
          : {}),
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

    const {
      vodafoneCashNumber,
      instaPayId,
      paymentInstructions,
      paymobEnabled,
      paymobApiKey,
      paymobSecretKey,
      paymobPublicKey,
      paymobCardIntegrationId,
      paymobWalletIntegrationId,
      paymobHmacSecret,
    } = req.body;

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
        paymobEnabled: typeof paymobEnabled === "boolean" ? paymobEnabled : false,
        paymobApiKey: isNonEmptyString(paymobApiKey) ? paymobApiKey.trim() : null,
        paymobSecretKey: isNonEmptyString(paymobSecretKey) ? paymobSecretKey.trim() : null,
        paymobPublicKey: isNonEmptyString(paymobPublicKey) ? paymobPublicKey.trim() : null,
        paymobCardIntegrationId: isNonEmptyString(paymobCardIntegrationId) ? paymobCardIntegrationId.trim() : null,
        paymobWalletIntegrationId: isNonEmptyString(paymobWalletIntegrationId) ? paymobWalletIntegrationId.trim() : null,
        paymobHmacSecret: isNonEmptyString(paymobHmacSecret) ? paymobHmacSecret.trim() : null,
      },
      select: {
        vodafoneCashNumber: true,
        instaPayId: true,
        paymentInstructions: true,
        paymobEnabled: true,
        paymobApiKey: true,
        paymobSecretKey: true,
        paymobPublicKey: true,
        paymobCardIntegrationId: true,
        paymobWalletIntegrationId: true,
        paymobHmacSecret: true,
      },
    });

    audit("PAYMENT_SETTINGS_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId });

    res.json({ message: "تم حفظ بيانات الدفع بنجاح", settings: updatedTenant });
  } catch (error) {
    next(error);
  }
};

/**
 * Initiate Online Payment via Paymob Gateway for Course Enrollment
 */
export const initiatePaymobCheckout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId, couponCode, idempotencyKey } = req.body;
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!tenantId || !studentId || !isNonEmptyString(courseId)) {
      res.status(400).json({ error: "Course, student authentication, and tenant context are required." });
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

    const [studentUser, course, tenant] = await Promise.all([
      prisma.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { id: true, firstName: true, lastName: true, email: true, phone: true, isSuspended: true },
      }),
      prisma.course.findFirst({
        where: { id: courseId, tenantId, isPublished: true },
        select: { id: true, title: true, price: true },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { subdomain: true, name: true },
      }),
    ]);

    if (!studentUser || studentUser.isSuspended) {
      res.status(403).json({ error: "عذراً، حسابك غير مسموح له بإتمام عمليات الشراء حالياً." });
      return;
    }

    if (!course || !tenant) {
      res.status(404).json({ error: "Course or Academy not found." });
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

    // If 100% discount coupon applied
    if (finalAmount === 0) {
      const result = await prisma.$transaction(async (tx) => {
        if (appliedCouponId) {
          await tx.coupon.updateMany({
            where: { id: appliedCouponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
            data: { usedCount: { increment: 1 } },
          });
        }
        const receipt = await tx.paymentReceipt.create({
          data: {
            studentId,
            courseId,
            amount: 0,
            receiptImageUrl: "AUTO_APPROVED_COUPON",
            paymentMethod: "PAYMOB",
            status: "APPROVED",
            couponId: appliedCouponId,
            idempotencyKey: isNonEmptyString(idempotencyKey) ? idempotencyKey.trim() : `FREE_${Date.now()}`,
            tenantId,
            priceAtPurchase: course.price,
          },
        });
        await tx.enrollment.upsert({
          where: { studentId_courseId: { studentId, courseId } },
          create: { studentId, courseId, tenantId, status: "ACTIVE" },
          update: { status: "ACTIVE" },
        });
        return receipt;
      });

      res.status(200).json({
        message: "تم التسجيل في الكورس بنجاح ومجاناً عبر الكوبون!",
        autoApproved: true,
        receiptId: result.id,
      });
      return;
    }

    // Verify Paymob availability
    const credentials = await getPaymobCredentials(tenantId);
    if (!credentials) {
      res.status(400).json({
        error: "بوابة الدفع الإلكتروني Paymob غير مفعلة حالياً في هذه الأكاديمية. يمكنك استخدام التحويل اليدوي.",
      });
      return;
    }

    const uniqueIdempKey = isNonEmptyString(idempotencyKey)
      ? idempotencyKey.trim()
      : `PAYMOB_${studentId}_${courseId}_${Date.now()}`;

    // Create or reuse pending receipt
    let receipt = await prisma.paymentReceipt.findFirst({
      where: { idempotencyKey: uniqueIdempKey, tenantId, studentId, status: "PENDING" },
    });

    if (!receipt) {
      receipt = await prisma.paymentReceipt.create({
        data: {
          studentId,
          courseId,
          amount: finalAmount,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          couponId: appliedCouponId,
          idempotencyKey: uniqueIdempKey,
          tenantId,
          priceAtPurchase: course.price,
        },
      });
    }

    const session = await createPaymobCheckoutSession({
      receiptId: receipt.id,
      amount: finalAmount,
      currency: "EGP",
      courseTitle: course.title,
      student: {
        id: studentUser.id,
        email: studentUser.email,
        firstName: studentUser.firstName,
        lastName: studentUser.lastName,
        phone: studentUser.phone,
      },
      tenantId,
      tenantSubdomain: tenant.subdomain,
      credentials,
    });

    if (session.orderId) {
      await prisma.paymentReceipt.update({
        where: { id: receipt.id },
        data: { paymobOrderId: session.orderId },
      });
    }

    audit("PAYMOB_CHECKOUT_INITIATED", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      receiptId: receipt.id,
      courseId,
      amount: finalAmount,
      orderId: session.orderId,
    });

    res.json({
      checkoutUrl: session.checkoutUrl,
      clientSecret: session.clientSecret,
      receiptId: receipt.id,
      amount: finalAmount,
    });
  } catch (error: any) {
    logger.error("Error in initiatePaymobCheckout", { error: error.message });
    next(error);
  }
};

/**
 * Public Webhook Handler for Paymob Transaction Processed Callbacks
 */
export const handlePaymobWebhook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const payload = req.body;
    const obj = payload?.obj || payload;

    if (!obj) {
      res.status(400).json({ error: "Invalid webhook payload" });
      return;
    }

    let tenantId = (req.query.tenantId as string) || obj.customer?.extras?.tenantId;
    let receiptId = (req.query.receiptId as string) || obj.customer?.extras?.receiptId;

    const orderId = obj.order?.id?.toString() || obj.order_id?.toString();
    const transactionId = obj.id?.toString();

    let receipt = null;
    if (receiptId) {
      receipt = await prisma.paymentReceipt.findUnique({
        where: { id: receiptId },
        include: { coupon: true, course: true, student: true, tenant: true },
      });
    } else if (orderId) {
      receipt = await prisma.paymentReceipt.findFirst({
        where: { paymobOrderId: orderId },
        include: { coupon: true, course: true, student: true, tenant: true },
      });
    }

    if (receipt && !tenantId) {
      tenantId = receipt.tenantId;
    }

    // HMAC Verification
    const credentials = await getPaymobCredentials(tenantId);
    const hmacSecret = credentials?.hmacSecret || env.PAYMOB_HMAC_SECRET;
    const receivedHmac = (req.query.hmac as string) || (req.headers["x-paymob-hmac"] as string) || payload?.hmac;

    if (hmacSecret && receivedHmac) {
      const isValidHmac = verifyPaymobHmac(payload, hmacSecret, receivedHmac);
      if (!isValidHmac) {
        logger.warn("Paymob Webhook HMAC verification failed", { receivedHmac, tenantId });
        res.status(401).json({ error: "Invalid HMAC signature" });
        return;
      }
    }

    const isSuccess = obj.success === true || obj.success === "true";
    const isPending = obj.pending === true || obj.pending === "true";
    const isRefunded = obj.is_refunded === true || obj.is_refunded === "true";

    if (!receipt) {
      logger.warn("Paymob Webhook: Receipt not found for transaction", { orderId, transactionId });
      res.status(200).json({ received: true, status: "unmatched" });
      return;
    }

    if (receipt.status === "APPROVED") {
      res.status(200).json({ received: true, status: "already_approved" });
      return;
    }

    if (isSuccess && !isPending && !isRefunded) {
      await prisma.$transaction(async (tx) => {
        if (receipt.couponId) {
          await tx.coupon.updateMany({
            where: { id: receipt.couponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
            data: { usedCount: { increment: 1 } },
          });
        }

        await tx.paymentReceipt.update({
          where: { id: receipt.id },
          data: {
            status: "APPROVED",
            paymobTransactionId: transactionId || null,
            paymentMethod: "PAYMOB",
            notes: `Paymob Transaction ID: ${transactionId} | Source: ${obj.source_data?.type || "Online"} (${obj.source_data?.sub_type || "Card/Wallet"})`,
          },
        });

        if (receipt.courseId) {
          await tx.enrollment.upsert({
            where: {
              studentId_courseId: { studentId: receipt.studentId, courseId: receipt.courseId },
            },
            create: {
              studentId: receipt.studentId,
              courseId: receipt.courseId,
              tenantId: receipt.tenantId,
              status: "ACTIVE",
            },
            update: { status: "ACTIVE" },
          });
        }
      });

      audit("PAYMOB_PAYMENT_SUCCESS", { req, actorId: receipt.studentId, actorRole: "STUDENT", tenantId: receipt.tenantId }, {
        receiptId: receipt.id,
        transactionId,
        orderId,
        amount: Number(receipt.amount),
      });

      if (receipt.student?.email && receipt.course?.title) {
        notifyStudentEnrollmentApproved(
          receipt.student.email,
          receipt.tenant?.name || "الأكاديمية",
          receipt.course.title
        );
      }

      logger.info("Paymob Payment successfully approved and enrollment activated", {
        receiptId: receipt.id,
        studentId: receipt.studentId,
        courseId: receipt.courseId,
      });

      res.status(200).json({ received: true, status: "approved" });
      return;
    } else if (!isSuccess && !isPending) {
      await prisma.paymentReceipt.update({
        where: { id: receipt.id },
        data: {
          status: "REJECTED",
          paymobTransactionId: transactionId || null,
          notes: `Paymob Payment Failed: ${obj.data?.message || "Declined"}`,
        },
      });

      res.status(200).json({ received: true, status: "declined" });
      return;
    }

    res.status(200).json({ received: true, status: "pending" });
  } catch (error: any) {
    logger.error("Error in handlePaymobWebhook", { error: error.message });
    next(error);
  }
};

/**
 * Verify Paymob Payment Status for frontend callback
 */
export const verifyPaymobPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const receiptId = getParam(req, "receiptId");
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!receiptId || !tenantId || !studentId) {
      res.status(400).json({ error: "Missing required parameters." });
      return;
    }

    const receipt = await prisma.paymentReceipt.findFirst({
      where: { id: receiptId, tenantId, studentId },
      include: {
        course: { select: { id: true, title: true } },
      },
    });

    if (!receipt) {
      res.status(404).json({ error: "Receipt not found." });
      return;
    }

    let isEnrolled = false;
    if (receipt.courseId) {
      const enrollment = await prisma.enrollment.findFirst({
        where: { studentId, courseId: receipt.courseId, tenantId, status: "ACTIVE" },
        select: { id: true },
      });
      isEnrolled = !!enrollment;
    }

    res.json({
      status: receipt.status,
      receiptId: receipt.id,
      amount: Number(receipt.amount),
      course: receipt.course,
      isEnrolled,
      transactionId: receipt.paymobTransactionId,
    });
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

    const existingIdempotentReceipt = await prisma.paymentReceipt.findFirst({
      where: { idempotencyKey: idempotencyKey.trim(), tenantId, studentId },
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
        select: { id: true, title: true, price: true },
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
      try {
        const result = await prisma.$transaction(
          async (tx) => {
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
              },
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
          },
          { isolationLevel: "Serializable" }
        );

        audit("PAYMENT_RECEIPT_AUTO_APPROVE", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
          receiptId: result.id,
          courseId,
          couponId: appliedCouponId,
        });

        res.status(201).json({ message: "تم تسجيلك في الكورس بنجاح وتفعيل الكوبون!", receipt: result });
        return;
      } catch (err: any) {
        if (err.message === "COUPON_EXHAUSTED") {
          res.status(400).json({ error: "هذا الكوبون استنفد الحد الأقصى للاستخدام." });
          return;
        }
        throw err;
      }
    }

    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId,
        courseId,
        amount: parsedAmount,
        receiptImageUrl,
        senderPhone: isNonEmptyString(senderPhone) ? senderPhone.trim() : null,
        paymentMethod: paymentMethod || "VODAFONE_CASH",
        status: "PENDING",
        couponId: appliedCouponId,
        idempotencyKey: idempotencyKey.trim(),
        referenceNumber: isNonEmptyString(referenceNumber) ? referenceNumber.trim() : null,
        tenantId,
        priceAtPurchase: course.price,
      },
    });

    audit("PAYMENT_RECEIPT_SUBMIT", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      receiptId: receipt.id,
      courseId,
      amount: parsedAmount,
      couponId: appliedCouponId,
      paymentMethod: receipt.paymentMethod,
    });

    res.status(201).json({ message: "Payment receipt submitted successfully", receipt });

    // Notify teachers/admins of this tenant (fire-and-forget)
    Promise.all([
      prisma.user.findFirst({
        where: { tenantId, role: "TENANT_ADMIN" },
        select: { email: true },
      }),
      prisma.user.findUnique({
        where: { id: studentId },
        select: { firstName: true, lastName: true },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true },
      }),
    ]).then(([admin, student, tenant]) => {
      if (admin?.email && student && tenant) {
        const studentName = `${student.firstName} ${student.lastName}`;
        notifyTeacherNewReceipt(admin.email, tenant.name, studentName, course.title, parsedAmount);
      }
    }).catch(() => {});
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

    const result = await prisma.$transaction(
      async (tx) => {
        const receipt = await tx.paymentReceipt.findFirst({
          where: { id, tenantId, status: "PENDING" },
          select: {
            id: true,
            studentId: true,
            courseId: true,
            tenantId: true,
            couponId: true,
            priceAtPurchase: true,
          },
        });

        if (!receipt || !receipt.courseId) {
          throw new Error("Pending receipt not found or invalid course");
        }

        const [studentUser, course] = await Promise.all([
          tx.user.findFirst({
            where: { id: receipt.studentId, tenantId, role: "STUDENT" },
            select: { isSuspended: true },
          }),
          tx.course.findFirst({
            where: { id: receipt.courseId, tenantId, isPublished: true },
            select: { price: true },
          }),
        ]);

        if (!studentUser || studentUser.isSuspended) {
          throw new Error("Receipt student does not belong to this tenant or is suspended");
        }

        if (!course) {
          throw new Error("Course is not published or does not belong to this tenant");
        }

        if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(course.price)) {
          throw new Error("سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
        }

        if (receipt.couponId) {
          const couponUpdate = await tx.coupon.updateMany({
            where: {
              id: receipt.couponId,
              tenantId,
              usedCount: { lt: prisma.coupon.fields.maxUses },
            },
            data: { usedCount: { increment: 1 } },
          });

          if (couponUpdate.count === 0) {
            throw new Error("Coupon has exceeded its maximum allowed uses");
          }
        }

        const { count } = await tx.paymentReceipt.updateMany({
          where: { id, tenantId, status: "PENDING" },
          data: { status: "APPROVED" },
        });

        if (count === 0) {
          throw new Error("Pending receipt is no longer available");
        }

        const updatedReceipt = await tx.paymentReceipt.findUniqueOrThrow({ where: { id } });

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
            tenantId,
            status: "ACTIVE",
          },
          update: { status: "ACTIVE" },
        });

        return { receipt: updatedReceipt, enrollment };
      },
      { isolationLevel: "Serializable" }
    );

    audit("PAYMENT_APPROVE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      receiptId: result.receipt.id,
      studentId: result.receipt.studentId,
      courseId: result.receipt.courseId,
      enrollmentId: result.enrollment.id,
    });

    res.json({ message: "Payment approved and student enrolled", data: result });

    const receipt = result.receipt as { studentId: string; courseId: string; tenantId: string };
    if (receipt.courseId) {
      Promise.all([
        prisma.user.findUnique({ where: { id: receipt.studentId }, select: { email: true } }),
        prisma.course.findUnique({ where: { id: receipt.courseId }, select: { title: true } }),
        prisma.tenant.findUnique({ where: { id: receipt.tenantId }, select: { name: true } }),
      ]).then(([u, c, t]) => {
        if (u?.email && c) notifyStudentEnrollmentApproved(u.email, t?.name || "الأكاديمية", c.title);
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

    const updatedReceipt = await prisma.$transaction(async (tx) => {
      const receipt = await tx.paymentReceipt.findFirst({
        where: { id, tenantId, status: "PENDING" },
        select: { id: true, couponId: true },
      });
      if (!receipt) return null;

      const { count } = await tx.paymentReceipt.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "REJECTED" },
      });

      if (count === 0) return null;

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

    const rec = updatedReceipt as { studentId: string; courseId: string; tenantId: string };
    Promise.all([
      prisma.user.findUnique({ where: { id: rec.studentId }, select: { email: true } }),
      prisma.course.findUnique({ where: { id: rec.courseId }, select: { title: true } }),
      prisma.tenant.findUnique({ where: { id: rec.tenantId }, select: { name: true } }),
    ]).then(([u, c, t]) => {
      if (u?.email && c) notifyStudentEnrollmentRejected(u.email, t?.name || "الأكاديمية", c.title);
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
          data: { status: "SUSPENDED" },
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
