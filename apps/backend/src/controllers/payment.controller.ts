import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { validateReceiptImageKey } from "../utils/storage";
import { verifyUploadedObject } from "../utils/uploadVerification";
import { withPresignedReceipt } from "../utils/presign";
import { audit } from "../utils/audit";
import { notifyTeacherNewReceipt, notifyStudentEnrollmentApproved, notifyStudentEnrollmentRejected } from "../utils/email";
import { validateAndCalculateCoupon } from "../utils/coupon";
import { createNotification, notifyTenantStaff } from "../utils/notification";
import { getPlanLimits } from "../config/plans";
import { isPaymobGloballyEnabled } from "../config/features";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";
import {
  createPaymobCheckoutSession,
  getPaymobCredentials,
  verifyPaymobHmac,
} from "../utils/paymob.service";
import { logger } from "../utils/logger";

// Methods a student may declare on a manually-uploaded receipt. PAYMOB is
// deliberately excluded: gateway payments are only ever created server-side by
// the checkout/webhook flow, never from a client-supplied screenshot.
export const PAYMENT_METHODS = ["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const isValidPaymentMethod = (value: unknown): value is PaymentMethod => {
  return typeof value === "string" && PAYMENT_METHODS.includes(value as PaymentMethod);
};

const maskSecret = (val: string | null | undefined): string | null => {
  if (!val) return null;
  if (val.length <= 8) return "••••••••";
  return `${val.slice(0, 4)}••••••••${val.slice(-4)}`;
};

const isMaskedValue = (val: unknown): boolean => {
  return typeof val === "string" && (val.includes("••••") || val.includes("****"));
};

const formatPaymentSettingsForResponse = (tenant: any) => {
  if (!tenant) return tenant;
  return {
    ...tenant,
    // While the gateway is globally disabled the UI must never present it as
    // available, even if a tenant stored paymobEnabled=true previously.
    ...(tenant.paymobEnabled !== undefined
      ? { paymobEnabled: Boolean(tenant.paymobEnabled) && isPaymobGloballyEnabled }
      : {}),
    ...(tenant.paymobApiKey !== undefined ? { paymobApiKey: maskSecret(tenant.paymobApiKey) } : {}),
    ...(tenant.paymobSecretKey !== undefined ? { paymobSecretKey: maskSecret(tenant.paymobSecretKey) } : {}),
    ...(tenant.paymobHmacSecret !== undefined ? { paymobHmacSecret: maskSecret(tenant.paymobHmacSecret) } : {}),
  };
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

    res.json({ settings: formatPaymentSettingsForResponse(tenant) });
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

    const updateData: any = {
      vodafoneCashNumber: isNonEmptyString(vodafoneCashNumber) ? vodafoneCashNumber.trim() : null,
      instaPayId: isNonEmptyString(instaPayId) ? instaPayId.trim() : null,
      paymentInstructions: isNonEmptyString(paymentInstructions) ? paymentInstructions.trim() : null,
      paymobEnabled: typeof paymobEnabled === "boolean" ? paymobEnabled : false,
      paymobPublicKey: isNonEmptyString(paymobPublicKey) ? paymobPublicKey.trim() : null,
      paymobCardIntegrationId: isNonEmptyString(paymobCardIntegrationId) ? paymobCardIntegrationId.trim() : null,
      paymobWalletIntegrationId: isNonEmptyString(paymobWalletIntegrationId) ? paymobWalletIntegrationId.trim() : null,
    };

    if (paymobApiKey !== undefined && !isMaskedValue(paymobApiKey)) {
      updateData.paymobApiKey = isNonEmptyString(paymobApiKey) ? paymobApiKey.trim() : null;
    }
    if (paymobSecretKey !== undefined && !isMaskedValue(paymobSecretKey)) {
      updateData.paymobSecretKey = isNonEmptyString(paymobSecretKey) ? paymobSecretKey.trim() : null;
    }
    if (paymobHmacSecret !== undefined && !isMaskedValue(paymobHmacSecret)) {
      updateData.paymobHmacSecret = isNonEmptyString(paymobHmacSecret) ? paymobHmacSecret.trim() : null;
    }

    const updatedTenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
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

    res.json({ message: "تم حفظ بيانات الدفع بنجاح", settings: formatPaymentSettingsForResponse(updatedTenant) });
  } catch (error) {
    next(error);
  }
};

/**
 * Initiate Online Payment via Paymob Gateway for Course Enrollment
 */
export const initiatePaymobCheckout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId, lessonId, moduleId, couponCode, idempotencyKey } = req.body;
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!tenantId || !studentId || !isNonEmptyString(courseId)) {
      res.status(400).json({ error: "Course, student authentication, and tenant context are required." });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (!acceptsNewEnrollments(health)) {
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
        where: { id: courseId, tenantId, isPublished: true, deletedAt: null },
        select: { id: true, title: true, price: true },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { subdomain: true, name: true, plan: true },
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

    if (lessonId) {
      res.status(400).json({ error: "الشراء المنفرد للحصص لم يعد متاحاً؛ اختر الوحدة كاملة." });
      return;
    }
    let module: { id: string; title: string; price: any } | null = null;
    if (isNonEmptyString(moduleId)) {
      if (!getPlanLimits(tenant.plan).allowModuleSales) {
        res.status(403).json({ error: "بيع الوحدات غير متاح في باقة هذه الأكاديمية." });
        return;
      }
      module = await prisma.module.findFirst({
        where: { id: moduleId.trim(), courseId, tenantId, deletedAt: null, isIndependentlyPurchasable: true },
        select: { id: true, title: true, price: true },
      });
      if (!module || module.price === null || Number(module.price) <= 0) {
        res.status(400).json({ error: "هذه الوحدة غير متاحة للشراء المستقل." });
        return;
      }
      if (await prisma.moduleEnrollment.findFirst({
        where: { studentId, moduleId: module.id, tenantId, status: "ACTIVE" },
        select: { id: true },
      })) {
        res.status(409).json({ error: "أنت مشترك بالفعل في هذه الوحدة." });
        return;
      }
    }

    let lesson: { id: string; title: string; price: any } | null = null;
    if (lessonId && isNonEmptyString(lessonId)) {
      const planLimits = getPlanLimits(tenant.plan);
      if (!planLimits.allowModuleSales) {
        res.status(403).json({ error: "شراء الحصص المنفردة غير متاح في باقة هذه الأكاديمية." });
        return;
      }
      lesson = await prisma.lesson.findFirst({
        where: { id: lessonId.trim(), module: { courseId }, tenantId, isAvailableIndividually: true },
        select: { id: true, title: true, price: true },
      });
      if (!lesson || lesson.price === null) {
        res.status(400).json({ error: "هذه الحصة غير متاحة للشراء المنفرد." });
        return;
      }

      const existingLessonEnrollment = await prisma.lessonEnrollment.findUnique({
        where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
        select: { id: true },
      });
      if (existingLessonEnrollment) {
        res.status(409).json({ error: "أنت مشترك بالفعل في هذه الحصة." });
        return;
      }
    }

    let finalAmount = lesson ? Number(lesson.price) : module ? Number(module.price) : Number(course.price);
    let appliedCouponId: string | null = null;

    if (couponCode && isNonEmptyString(couponCode)) {
      const validation = await validateAndCalculateCoupon(couponCode, tenantId, courseId, finalAmount, lesson?.id, module?.id);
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
          const couponUpdate = await tx.coupon.updateMany({
            where: { id: appliedCouponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
            data: { usedCount: { increment: 1 } },
          });
          if (couponUpdate.count === 0) {
            throw new Error("COUPON_EXHAUSTED");
          }
        }
        const receipt = await tx.paymentReceipt.create({
          data: {
            studentId,
            courseId,
            lessonId: lesson ? lesson.id : null,
            moduleId: module?.id ?? null,
            amount: 0,
            receiptImageUrl: "AUTO_APPROVED_COUPON",
            paymentMethod: "PAYMOB",
            status: "APPROVED",
            couponId: appliedCouponId,
            idempotencyKey: isNonEmptyString(idempotencyKey) ? idempotencyKey.trim() : `FREE_${Date.now()}`,
            tenantId,
            priceAtPurchase: lesson ? lesson.price : module ? module.price : course.price,
          },
        });
        if (lesson) {
          await tx.lessonEnrollment.upsert({
            where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
            create: { studentId, lessonId: lesson.id, tenantId },
            update: {},
          });
        } else if (module) {
          await tx.moduleEnrollment.upsert({
            where: { studentId_moduleId: { studentId, moduleId: module.id } },
            create: { studentId, moduleId: module.id, tenantId, status: "ACTIVE" },
            update: { status: "ACTIVE" },
          });
        } else {
          await tx.enrollment.upsert({
            where: { studentId_courseId: { studentId, courseId } },
            create: { studentId, courseId, tenantId, status: "ACTIVE" },
            update: { status: "ACTIVE" },
          });
        }
        return receipt;
      }, { isolationLevel: "Serializable" });

      res.status(200).json({
        message: lesson ? "تم الاشتراك في الحصة بنجاح ومجاناً عبر الكوبون!" : "تم التسجيل في الكورس بنجاح ومجاناً عبر الكوبون!",
        autoApproved: true,
        receiptId: result.id,
      });
      return;
    }

    // Verify Paymob availability (controlled by the global feature switch)
    const credentials = await getPaymobCredentials(tenantId);
    if (!credentials || !isPaymobGloballyEnabled) {
      res.status(400).json({
        error: "خدمة الدفع عبر Paymob غير متوفرة حالياً وستتوفر قريباً. يرجى استخدام التحويل اليدوي لإتمام الاشتراك.",
      });
      return;
    }

    const uniqueIdempKey = isNonEmptyString(idempotencyKey)
      ? idempotencyKey.trim()
      : `PAYMOB_${studentId}_${lesson ? lesson.id : courseId}_${Date.now()}`;

    // Create or reuse pending receipt
    let receipt = await prisma.paymentReceipt.findFirst({
      where: { idempotencyKey: uniqueIdempKey, tenantId, studentId, status: "PENDING" },
    });

    // A reused idempotency key must describe the exact same checkout. Otherwise
    // the stale receipt would be sent to the gateway with a stale amount/course
    // and the webhook amount guard would reject the real payment.
    if (
      receipt &&
      (receipt.courseId !== courseId ||
        (receipt.lessonId ?? null) !== (lesson ? lesson.id : null) ||
        (receipt.moduleId ?? null) !== (module ? module.id : null) ||
        Math.round(Number(receipt.amount) * 100) !== Math.round(finalAmount * 100) ||
        (receipt.couponId ?? null) !== appliedCouponId)
    ) {
      res.status(409).json({ error: "مفتاح عدم التكرار مستخدم بالفعل لطلب شراء مختلف. يرجى تحديث الصفحة والمحاولة من جديد." });
      return;
    }

    if (!receipt) {
      receipt = await prisma.paymentReceipt.create({
        data: {
          studentId,
          courseId,
          lessonId: lesson ? lesson.id : null,
          moduleId: module?.id ?? null,
          amount: finalAmount,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          couponId: appliedCouponId,
          idempotencyKey: uniqueIdempKey,
          tenantId,
          priceAtPurchase: lesson ? lesson.price : module ? module.price : course.price,
        },
      });
    }

    const itemTitle = lesson ? `حصة: ${lesson.title} (${course.title})` : module ? `وحدة: ${module.title} (${course.title})` : course.title;

    const session = await createPaymobCheckoutSession({
      receiptId: receipt.id,
      amount: finalAmount,
      currency: "EGP",
      courseTitle: itemTitle,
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
      lessonId: lesson ? lesson.id : null,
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
    if (error.message === "COUPON_EXHAUSTED") {
      res.status(400).json({ error: "هذا الكوبون استنفد الحد الأقصى للاستخدام." });
      return;
    }
    if (error.code === "P2034" || error.message?.includes("could not serialize")) {
      res.status(409).json({ error: "حدث تعارض أثناء معالجة الطلب. يرجى المحاولة مرة أخرى." });
      return;
    }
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

    // SEC-03: Never trust tenantId from query params — derive it solely from
    // the receipt record found in our database.
    const receiptId = (req.query.receiptId as string) || obj.customer?.extras?.receiptId;

    // `order.id` is part of the HMAC-signed field list, so it is the only
    // trustworthy correlation key. The query-string `receiptId` is an unsigned
    // hint and can be swapped by anyone who replayed a captured webhook.
    const orderId = obj.order?.id?.toString() || obj.order_id?.toString();
    const transactionId = obj.id?.toString();

    if (!orderId) {
      logger.warn("Paymob Webhook rejected: payload has no order reference");
      res.status(400).json({ error: "Missing order reference" });
      return;
    }

    const receiptInclude = { coupon: true, course: true, lesson: true, student: true, tenant: true } as const;

    const orderMatches = await prisma.paymentReceipt.findMany({
      where: { paymobOrderId: orderId },
      include: receiptInclude,
      take: 2,
    });

    if (orderMatches.length > 1) {
      // paymob order ids are only unique per merchant account; more than one
      // match means the DB is inconsistent — never guess which one to approve.
      logger.error("Paymob Webhook: multiple receipts share the same order id", { orderId });
      res.status(409).json({ error: "Ambiguous order reference" });
      return;
    }

    let receipt = orderMatches[0] ?? null;

    if (receiptId && receipt && receipt.id !== receiptId) {
      logger.warn("Paymob Webhook receiptId does not match the signed order", { receiptId, orderId });
      res.status(400).json({ error: "Receipt does not match the signed order" });
      return;
    }

    // Legacy fallback: a receipt that has no bound order id yet can be adopted
    // from the hint, but only when the signed order does not match any receipt.
    if (!receipt && receiptId) {
      const hinted = await prisma.paymentReceipt.findUnique({
        where: { id: receiptId },
        include: receiptInclude,
      });
      if (hinted && !hinted.paymobOrderId) {
        receipt = hinted;
      }
    }

    // Derive tenantId from the trusted database record, not from the request.
    const tenantId = receipt?.tenantId || null;

    // SEC-02: HMAC verification is mandatory in every environment. Accepting an
    // unsigned webhook in staging/dev would let anyone approve receipts.
    const credentials = tenantId ? await getPaymobCredentials(tenantId) : null;
    const hmacSecret = credentials?.hmacSecret || env.PAYMOB_HMAC_SECRET;
    const receivedHmac = (req.query.hmac as string) || (req.headers["x-paymob-hmac"] as string) || payload?.hmac;

    if (!hmacSecret) {
      logger.error("Paymob HMAC secret is not configured — rejecting webhook");
      res.status(500).json({ error: "Webhook security misconfiguration" });
      return;
    }

    if (!receivedHmac) {
      logger.warn("Paymob Webhook missing HMAC signature", { tenantId });
      res.status(401).json({ error: "Missing HMAC signature" });
      return;
    }
    const isValidHmac = verifyPaymobHmac(payload, hmacSecret, receivedHmac);
    if (!isValidHmac) {
      logger.warn("Paymob Webhook HMAC verification failed", { tenantId, orderId });
      res.status(401).json({ error: "Invalid HMAC signature" });
      return;
    }

    const isSuccess = obj.success === true || obj.success === "true";
    const isPending = obj.pending === true || obj.pending === "true";
    const isRefunded = obj.is_refunded === true || obj.is_refunded === "true";
    const isVoided = obj.is_voided === true || obj.is_voided === "true";

    if (!receipt) {
      logger.warn("Paymob Webhook: Receipt not found for transaction", { orderId, transactionId });
      res.status(200).json({ received: true, status: "unmatched" });
      return;
    }

    // Refund / void callbacks reverse an already-approved payment. They must be
    // handled before the "already approved" shortcut below.
    if (isRefunded || isVoided) {
      const reversed = await prisma.$transaction(async (tx) => {
        const { count } = await tx.paymentReceipt.updateMany({
          where: { id: receipt.id, status: "APPROVED" },
          data: {
            status: "REFUNDED",
            ...(transactionId ? { paymobTransactionId: transactionId } : {}),
            notes: `Paymob ${isVoided ? "void" : "refund"} — transaction ${transactionId || "n/a"}`,
          },
        });
        if (count === 0) return false;

        if (receipt.couponId) {
          await tx.coupon.updateMany({
            where: { id: receipt.couponId, tenantId: receipt.tenantId, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }

        if (receipt.lessonId) {
          const otherApproved = await tx.paymentReceipt.findFirst({
            where: {
              studentId: receipt.studentId,
              lessonId: receipt.lessonId,
              tenantId: receipt.tenantId,
              status: "APPROVED",
            },
            select: { id: true },
          });
          if (!otherApproved) {
            await tx.lessonEnrollment.deleteMany({
              where: { studentId: receipt.studentId, lessonId: receipt.lessonId, tenantId: receipt.tenantId },
            });
          }
        } else if (receipt.moduleId) {
          const otherApproved = await tx.paymentReceipt.findFirst({
            where: { studentId: receipt.studentId, moduleId: receipt.moduleId, tenantId: receipt.tenantId, status: "APPROVED" },
            select: { id: true },
          });
          if (!otherApproved) {
            await tx.moduleEnrollment.updateMany({
              where: { studentId: receipt.studentId, moduleId: receipt.moduleId, tenantId: receipt.tenantId },
              data: { status: "SUSPENDED" },
            });
          }
        } else if (receipt.courseId) {
          // A student may hold more than one approved receipt for a course
          // (e.g. paid twice); refunding one must not revoke the enrollment.
          const otherApproved = await tx.paymentReceipt.findFirst({
            where: {
              studentId: receipt.studentId,
              courseId: receipt.courseId,
              tenantId: receipt.tenantId,
              status: "APPROVED",
            },
            select: { id: true },
          });
          if (!otherApproved) {
            await tx.enrollment.updateMany({
              where: { studentId: receipt.studentId, courseId: receipt.courseId, tenantId: receipt.tenantId },
              data: { status: "SUSPENDED" },
            });
          }
        }

        return true;
      });

      logger.info("Paymob Webhook reversal processed", { receiptId: receipt.id, isVoided, reversed });
      res.status(200).json({ received: true, status: reversed ? (isVoided ? "voided" : "refunded") : "already_processed" });
      return;
    }

    if (receipt.status === "APPROVED") {
      res.status(200).json({ received: true, status: "already_approved" });
      return;
    }

    if (receipt.status === "REFUNDED") {
      res.status(200).json({ received: true, status: "already_refunded" });
      return;
    }

    // Verify amount and currency if provided to prevent underpayment exploits
    if (obj.amount_cents !== undefined && obj.amount_cents !== null) {
      const expectedCents = Math.round(Number(receipt.amount) * 100);
      const receivedCents = Number(obj.amount_cents);
      if (Number.isFinite(expectedCents) && Number.isFinite(receivedCents) && receivedCents !== expectedCents) {
        logger.warn("Paymob Webhook amount mismatch", { expectedCents, receivedCents, receiptId: receipt.id });
        res.status(400).json({ error: "Amount mismatch between payment gateway and receipt" });
        return;
      }
    }

    if (obj.currency && receipt.currency && String(obj.currency).toUpperCase() !== String(receipt.currency).toUpperCase()) {
      logger.warn("Paymob Webhook currency mismatch", { expectedCurrency: receipt.currency, receivedCurrency: obj.currency });
      res.status(400).json({ error: "Currency mismatch between payment gateway and receipt" });
      return;
    }

    if (isSuccess && !isPending && !isRefunded && !isVoided) {
      let wasApproved = false;
      await prisma.$transaction(async (tx) => {
        // Atomic conditional update ensures only one concurrent webhook run approves
        const updateResult = await tx.paymentReceipt.updateMany({
          where: { id: receipt.id, status: "PENDING" },
          data: {
            status: "APPROVED",
            paymobTransactionId: transactionId || null,
            paymentMethod: "PAYMOB",
            notes: `Paymob Transaction ID: ${transactionId} | Source: ${obj.source_data?.type || "Online"} (${obj.source_data?.sub_type || "Card/Wallet"})`,
          },
        });

        if (updateResult.count === 0) {
          // Already approved concurrently
          return;
        }
        wasApproved = true;

        if (receipt.couponId) {
          await tx.coupon.updateMany({
            where: { id: receipt.couponId, usedCount: { lt: prisma.coupon.fields.maxUses } },
            data: { usedCount: { increment: 1 } },
          });
        }

        if (receipt.lessonId) {
          await tx.lessonEnrollment.upsert({
            where: {
              studentId_lessonId: { studentId: receipt.studentId, lessonId: receipt.lessonId },
            },
            create: {
              studentId: receipt.studentId,
              lessonId: receipt.lessonId,
              tenantId: receipt.tenantId,
            },
            update: {},
          });
        } else if (receipt.moduleId) {
          await tx.moduleEnrollment.upsert({
            where: { studentId_moduleId: { studentId: receipt.studentId, moduleId: receipt.moduleId } },
            create: { studentId: receipt.studentId, moduleId: receipt.moduleId, tenantId: receipt.tenantId, status: "ACTIVE" },
            update: { status: "ACTIVE" },
          });
        } else if (receipt.courseId) {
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

      if (!wasApproved) {
        res.status(200).json({ received: true, status: "already_approved" });
        return;
      }

      audit("PAYMOB_PAYMENT_SUCCESS", { req, actorId: receipt.studentId, actorRole: "STUDENT", tenantId: receipt.tenantId }, {
        receiptId: receipt.id,
        courseId: receipt.courseId,
        lessonId: receipt.lessonId,
        moduleId: receipt.moduleId,
        transactionId,
        amount: Number(receipt.amount),
      });

      if (receipt.moduleId) {
        Promise.all([
          prisma.user.findUnique({ where: { id: receipt.studentId }, select: { email: true } }),
          prisma.tenant.findUnique({ where: { id: receipt.tenantId }, select: { name: true } }),
        ]).then(([u, t]) => {
          if (u?.email) notifyStudentEnrollmentApproved(u.email, t?.name || "الأكاديمية", `وحدة من كورس ${receipt.courseId || "الدورة"}`);
        }).catch(() => {});
      } else if (receipt.lessonId) {
        Promise.all([
          prisma.lesson.findUnique({ where: { id: receipt.lessonId }, select: { title: true } }),
          prisma.user.findUnique({ where: { id: receipt.studentId }, select: { firstName: true, lastName: true } }),
        ]).then(([ls, st]) => {
          createNotification({
            userId: receipt.studentId,
            tenantId: receipt.tenantId,
            type: "ENROLLMENT_APPROVED",
            title: "تم تأكيد الدفع وتفعيل الحصة",
            message: `تم استلام دفعتك بنجاح وتفعيل اشتراكك في حصة "${ls?.title || "الحصة"}".`,
            link: `/courses/${receipt.courseId}/lessons/${receipt.lessonId}`,
          });
          notifyTenantStaff(receipt.tenantId, {
            type: "PAYMENT_RECEIVED",
            title: "دفعة جديدة مؤكدة لحصة (Paymob)",
            message: `قام الطالب ${st ? `${st.firstName} ${st.lastName}` : ""} بالدفع الإلكتروني لحصة "${ls?.title || "الحصة"}".`,
            link: "/dashboard",
          });
        }).catch(() => {});
      } else if (receipt.courseId) {
        Promise.all([
          prisma.course.findUnique({ where: { id: receipt.courseId }, select: { title: true } }),
          prisma.user.findUnique({ where: { id: receipt.studentId }, select: { firstName: true, lastName: true } }),
        ]).then(([c, st]) => {
          createNotification({
            userId: receipt.studentId,
            tenantId: receipt.tenantId,
            type: "ENROLLMENT_APPROVED",
            title: "تم تأكيد الدفع وتفعيل الكورس",
            message: `تم استلام دفعتك بنجاح وتفعيل اشتراكك في كورس "${c?.title || "الدورة"}".`,
            link: `/courses/${receipt.courseId}`,
          });
          notifyTenantStaff(receipt.tenantId, {
            type: "PAYMENT_RECEIVED",
            title: "دفعة جديدة مؤكدة (Paymob)",
            message: `قام الطالب ${st ? `${st.firstName} ${st.lastName}` : ""} بالدفع الإلكتروني والاشتراك في كورس "${c?.title || "الدورة"}".`,
            link: "/dashboard",
          });
        }).catch(() => {});
      }

      if (receipt.student?.email && receipt.course?.title) {
        notifyStudentEnrollmentApproved(
          receipt.student.email,
          receipt.tenant?.name || "الأكاديمية",
          receipt.lesson?.title ? `حصة: ${receipt.lesson.title} (${receipt.course.title})` : receipt.course.title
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
      // Conditional update: a late decline callback must never overwrite a
      // receipt that was already approved (or refunded).
      await prisma.paymentReceipt.updateMany({
        where: { id: receipt.id, status: "PENDING" },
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
    const { courseId, lessonId, moduleId, amount, receiptImageUrl, senderPhone, paymentMethod, couponCode, idempotencyKey, referenceNumber } = req.body;
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;
    const parsedAmount = Number(amount);

    if (!tenantId || !studentId || !isNonEmptyString(courseId) || !Number.isFinite(parsedAmount) || (lessonId && moduleId)) {
      res.status(400).json({ error: "Course, amount, authentication, and tenant context are required" });
      return;
    }
    if (lessonId) {
      res.status(400).json({ error: "الشراء المنفرد للحصص لم يعد متاحاً؛ اختر الوحدة كاملة." });
      return;
    }
    if (!isNonEmptyString(idempotencyKey)) {
      res.status(400).json({ error: "Idempotency key is required" });
      return;
    }

    const existingIdempotentReceipt = await prisma.paymentReceipt.findFirst({
      where: { idempotencyKey: idempotencyKey.trim(), tenantId, studentId },
    });
    if (existingIdempotentReceipt) {
      res.status(200).json({ message: "Receipt already submitted", receipt: existingIdempotentReceipt });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (!acceptsNewEnrollments(health)) {
      res.status(403).json({
        error: "انتهى اشتراك الأكاديمية ولا تستقبل طلبات اشتراك أو دفع جديدة حالياً.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
      });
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

      // The presigned PUT cannot bound the payload; inspect the stored object
      // before trusting it (missing objects are allowed for legacy keys).
      const objectCheck = await verifyUploadedObject(receiptImageUrl, {
        maxBytes: 10 * 1024 * 1024,
        allowedContentTypes: ["image/jpeg", "image/png", "application/pdf"],
      });
      if (!objectCheck.ok) {
        res.status(400).json({ error: objectCheck.error });
        return;
      }
    }

    // Reject reusing the same receipt image for another purchase (mirrors the
    // guard already present in the subscription-payment flow).
    if (receiptImageUrl) {
      const duplicateImage = await prisma.paymentReceipt.findFirst({
        where: {
          tenantId,
          receiptImageUrl: receiptImageUrl.trim(),
          status: { in: ["PENDING", "APPROVED", "REFUNDED"] },
        },
        select: { id: true },
      });
      if (duplicateImage) {
        res.status(409).json({ error: "هذه الصورة مستخدمة بالفعل في إيصال آخر. يرجى رفع إيصال دفع جديد." });
        return;
      }
    }

    const [userRecord, course, tenant] = await Promise.all([
      prisma.user.findFirst({
        where: { id: studentId, tenantId },
        select: { isSuspended: true, role: true },
      }),
      prisma.course.findFirst({
        where: { id: courseId, tenantId, isPublished: true, deletedAt: null },
        select: { id: true, title: true, price: true },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, plan: true },
      }),
    ]);

    if (!userRecord || userRecord.isSuspended) {
      res.status(403).json({ error: "عذراً، حسابك غير مسموح له بإرسال تحويلات حالياً." });
      return;
    }

    if (!course) {
      res.status(404).json({ error: "Course not found for this tenant" });
      return;
    }

    let module: { id: string; title: string; price: any } | null = null;
    if (isNonEmptyString(moduleId)) {
      if (!getPlanLimits(tenant?.plan || "FREE").allowModuleSales) {
        res.status(403).json({ error: "بيع الوحدات غير متاح في باقة هذه الأكاديمية." });
        return;
      }
      module = await prisma.module.findFirst({
        where: { id: moduleId.trim(), courseId, tenantId, deletedAt: null, isIndependentlyPurchasable: true },
        select: { id: true, title: true, price: true },
      });
      if (!module || module.price === null || Number(module.price) <= 0) {
        res.status(400).json({ error: "هذه الوحدة غير متاحة للشراء المستقل." });
        return;
      }
    }

    let lesson: { id: string; title: string; price: any } | null = null;
    if (lessonId && isNonEmptyString(lessonId)) {
      const planLimits = getPlanLimits(tenant?.plan || "FREE");
      if (!planLimits.allowModuleSales) {
        res.status(403).json({ error: "شراء الحصص المنفردة غير متاح في باقة هذه الأكاديمية." });
        return;
      }
      lesson = await prisma.lesson.findFirst({
        where: { id: lessonId.trim(), module: { courseId }, tenantId, isAvailableIndividually: true },
        select: { id: true, title: true, price: true },
      });
      if (!lesson || lesson.price === null) {
        res.status(400).json({ error: "هذه الحصة غير متاحة للشراء المنفرد." });
        return;
      }
    }

    let finalAmount = lesson ? Number(lesson.price) : module ? Number(module.price) : Number(course.price);
    let appliedCouponId: string | null = null;

    if (couponCode && isNonEmptyString(couponCode)) {
      const validation = await validateAndCalculateCoupon(couponCode, tenantId, courseId, finalAmount, lesson?.id, module?.id);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }
      finalAmount = validation.finalAmount!;
      appliedCouponId = validation.coupon!.id;
    }

    if (userRecord.role !== "STUDENT" && finalAmount > 0) {
      res.status(403).json({ error: "حسابات الإدارة لا يمكنها إرسال إيصالات دفع تجريبية. يمكنك تفعيل المحاضرات المجانية أو استخدام حساب طالب للتجربة." });
      return;
    }

    // Canonical cent-based comparison: never accept an amount that differs from
    // the server-authoritative price, and never persist a client-rounded value.
    if (Math.round(finalAmount * 100) !== Math.round(parsedAmount * 100)) {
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
      res.status(409).json({ error: lesson ? "أنت مشترك بالفعل في الكورس بالكامل ولديك وصول لهذه الحصة." : "You are already enrolled in this course." });
      return;
    }

    if (module && await prisma.moduleEnrollment.findFirst({
      where: { studentId, moduleId: module.id, tenantId, status: "ACTIVE" }, select: { id: true },
    })) {
      res.status(409).json({ error: "أنت مشترك بالفعل في هذه الوحدة." });
      return;
    }

    if (lesson) {
      const existingLessonEnrollment = await prisma.lessonEnrollment.findUnique({
        where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
        select: { id: true },
      });
      if (existingLessonEnrollment) {
        res.status(409).json({ error: "أنت مشترك بالفعل في هذه الحصة." });
        return;
      }
    }

    // Race-condition guard: reject if the student already has a PENDING receipt
    // for this item, regardless of the idempotency key (applies only to paid submissions).
    const existingPendingReceipt = await prisma.paymentReceipt.findFirst({
      where: {
        studentId,
        ...(lesson ? { lessonId: lesson.id } : module ? { moduleId: module.id } : { courseId }),
        tenantId,
        status: "PENDING",
      },
      select: { id: true },
    });
    if (finalAmount > 0 && existingPendingReceipt) {
      res.status(409).json({ error: lesson ? "لديك بالفعل إيصال قيد المراجعة لهذه الحصة." : "لديك بالفعل إيصال قيد المراجعة لهذا الكورس." });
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

            let receipt;
            if (existingPendingReceipt) {
              receipt = await tx.paymentReceipt.update({
                where: { id: existingPendingReceipt.id },
                data: {
                  amount: 0,
                  receiptImageUrl: "AUTO_APPROVED_COUPON",
                  status: "APPROVED",
                  couponId: appliedCouponId,
                  priceAtPurchase: lesson ? lesson.price : module ? module.price : course.price,
                  moduleId: module?.id ?? null,
                },
              });
            } else {
              receipt = await tx.paymentReceipt.create({
                data: {
                  studentId,
                  courseId,
                  lessonId: lesson ? lesson.id : null,
                  moduleId: module?.id ?? null,
                  amount: 0,
                  receiptImageUrl: "AUTO_APPROVED_COUPON",
                  tenantId,
                  status: "APPROVED",
                  couponId: appliedCouponId,
                  idempotencyKey: idempotencyKey.trim(),
                  priceAtPurchase: lesson ? lesson.price : module ? module.price : course.price,
                },
              });
            }

            if (lesson) {
              await tx.lessonEnrollment.upsert({
                where: {
                  studentId_lessonId: { studentId, lessonId: lesson.id },
                },
                create: {
                  studentId,
                  lessonId: lesson.id,
                  tenantId,
                },
                update: {},
              });
            } else if (module) {
              await tx.moduleEnrollment.upsert({
                where: { studentId_moduleId: { studentId, moduleId: module.id } },
                create: { studentId, moduleId: module.id, tenantId, status: "ACTIVE" },
                update: { status: "ACTIVE" },
              });
            } else {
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
            }

            return receipt;
          },
          { isolationLevel: "Serializable" }
        );

        audit("PAYMENT_RECEIPT_AUTO_APPROVE", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
          receiptId: result.id,
          courseId,
          lessonId: lesson ? lesson.id : null,
          couponId: appliedCouponId,
        });

        Promise.all([
          prisma.user.findUnique({ where: { id: studentId }, select: { firstName: true, lastName: true } }),
          prisma.course.findUnique({ where: { id: courseId }, select: { title: true } }),
        ]).then(([st, cr]) => {
          const itemLabel = lesson ? `حصة "${lesson.title}" من كورس "${cr?.title || "الدورة"}"` : `كورس "${cr?.title || "الدورة"}"`;
          createNotification({
            userId: studentId,
            tenantId,
            type: "ENROLLMENT_APPROVED",
            title: lesson ? "تم الاشتراك في الحصة بنجاح" : "تم التسجيل في الكورس بنجاح",
            message: `تم تفعيل اشتراكك في ${itemLabel} بنجاح.`,
            link: lesson ? `/courses/${courseId}/lessons/${lesson.id}` : `/courses/${courseId}`,
          });
          notifyTenantStaff(tenantId, {
            type: "PAYMENT_RECEIVED",
            title: lesson ? "طالب جديد في الحصة" : "طالب جديد في الكورس",
            message: `انضم الطالب ${st ? `${st.firstName} ${st.lastName}` : ""} إلى ${itemLabel}.`,
            link: "/dashboard",
          });
        }).catch(() => {});

        res.status(201).json({ message: lesson ? "تم تسجيلك في الحصة بنجاح وتفعيل الكوبون!" : "تم تسجيلك في الكورس بنجاح وتفعيل الكوبون!", receipt: result });
        return;
      } catch (err: any) {
        if (err.message === "COUPON_EXHAUSTED") {
          res.status(400).json({ error: "هذا الكوبون استنفد الحد الأقصى للاستخدام." });
          return;
        }
        throw err;
      }
    }

    // Use Serializable isolation to prevent race-condition duplicate PENDING
    // receipts when two concurrent requests pass the findFirst guard above.
    const receipt = await prisma.$transaction(
      async (tx) => {
        // Re-check inside the serializable transaction to close the race window.
        const duplicateCheck = await tx.paymentReceipt.findFirst({
          where: {
            studentId,
            ...(lesson ? { lessonId: lesson.id } : module ? { moduleId: module.id } : { courseId }),
            tenantId,
            status: "PENDING",
          },
          select: { id: true },
        });
        if (duplicateCheck) {
          throw new Error("DUPLICATE_PENDING_RECEIPT");
        }

        return tx.paymentReceipt.create({
          data: {
            studentId,
            courseId,
            lessonId: lesson ? lesson.id : null,
            moduleId: module?.id ?? null,
            amount: finalAmount,
            receiptImageUrl,
            senderPhone: isNonEmptyString(senderPhone) ? senderPhone.trim() : null,
            paymentMethod: paymentMethod || "VODAFONE_CASH",
            status: "PENDING",
            couponId: appliedCouponId,
            idempotencyKey: idempotencyKey.trim(),
            referenceNumber: isNonEmptyString(referenceNumber) ? referenceNumber.trim() : null,
            tenantId,
            priceAtPurchase: lesson ? lesson.price : module ? module.price : course.price,
          },
        });
      },
      { isolationLevel: "Serializable" }
    );

    audit("PAYMENT_RECEIPT_SUBMIT", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      receiptId: receipt.id,
      courseId,
      lessonId: lesson ? lesson.id : null,
      amount: finalAmount,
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
    ]).then(([admin, student, t]) => {
      const studentName = student ? `${student.firstName} ${student.lastName}` : "طالب";
      const itemTitle = lesson ? `حصة "${lesson.title}" من كورس "${course.title}"` : `كورس "${course.title}"`;
      if (admin?.email && student && t) {
        notifyTeacherNewReceipt(admin.email, t.name, studentName, itemTitle, parsedAmount);
      }
      notifyTenantStaff(tenantId, {
        type: "PAYMENT_RECEIVED",
        title: "طلب اشتراك جديد",
        message: `قام الطالب ${studentName} بتقديم إيصال اشتراك في ${itemTitle}.`,
        link: "/dashboard",
      });
    }).catch(() => {});
  } catch (error: any) {
    if (error.message === "DUPLICATE_PENDING_RECEIPT") {
      res.status(409).json({ error: "لديك بالفعل إيصال قيد المراجعة لهذا الطلب." });
      return;
    }
    // Prisma serialization conflict from the Serializable transaction
    if (error.code === "P2034" || error.message?.includes("could not serialize")) {
      res.status(409).json({ error: "لديك بالفعل إيصال قيد المراجعة لهذا الطلب." });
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

    const result = await prisma.$transaction(
      async (tx) => {
        const receipt = await tx.paymentReceipt.findFirst({
          where: { id, tenantId, status: "PENDING" },
          select: {
            id: true,
            studentId: true,
            courseId: true,
            lessonId: true,
            moduleId: true,
            tenantId: true,
            couponId: true,
            priceAtPurchase: true,
          },
        });

        if (!receipt || !receipt.courseId) {
          throw new Error("Pending receipt not found or invalid course");
        }

        const [studentUser, course, lesson, module] = await Promise.all([
          tx.user.findFirst({
            where: { id: receipt.studentId, tenantId, role: "STUDENT" },
            select: { isSuspended: true },
          }),
          tx.course.findFirst({
            where: { id: receipt.courseId, tenantId, isPublished: true },
            select: { price: true, title: true },
          }),
          receipt.lessonId
            ? tx.lesson.findFirst({
                where: { id: receipt.lessonId, tenantId },
                select: { id: true, title: true, price: true },
              })
            : Promise.resolve(null),
          receipt.moduleId
            ? tx.module.findFirst({ where: { id: receipt.moduleId, tenantId, courseId: receipt.courseId }, select: { id: true, title: true, price: true } })
            : Promise.resolve(null),
        ]);

        if (!studentUser || studentUser.isSuspended) {
          throw new Error("Receipt student does not belong to this tenant or is suspended");
        }

        if (!course) {
          throw new Error("Course is not published or does not belong to this tenant");
        }

        if (receipt.lessonId) {
          if (!lesson) {
            throw new Error("Lesson not found or does not belong to this tenant");
          }
          if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(lesson.price)) {
            throw new Error("سعر الحصة قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
          }
        } else if (receipt.moduleId) {
          if (!module) throw new Error("Module not found or does not belong to this tenant and course");
          if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(module.price)) {
            throw new Error("سعر الوحدة قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
          }
        } else {
          if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(course.price)) {
            throw new Error("سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
          }
        }

        // The student already paid the discounted price validated at submission;
        // approval must never be blocked by a coupon whose limit raced to zero
        // afterwards. Increment unconditionally so the usage ledger stays truthful.
        if (receipt.couponId) {
          await tx.coupon.updateMany({
            where: { id: receipt.couponId, tenantId },
            data: { usedCount: { increment: 1 } },
          });
        }

        const { count } = await tx.paymentReceipt.updateMany({
          where: { id, tenantId, status: "PENDING" },
          data: {
            status: "APPROVED",
            reviewedBy: req.user?.id || null,
            reviewedAt: new Date(),
          },
        });

        if (count === 0) {
          throw new Error("Pending receipt is no longer available");
        }

        const updatedReceipt = await tx.paymentReceipt.findUniqueOrThrow({ where: { id } });

        let enrollment = null;
        let lessonEnrollment = null;
        let moduleEnrollment = null;

        if (receipt.lessonId) {
          lessonEnrollment = await tx.lessonEnrollment.upsert({
            where: {
              studentId_lessonId: {
                studentId: receipt.studentId,
                lessonId: receipt.lessonId,
              },
            },
            create: {
              studentId: receipt.studentId,
              lessonId: receipt.lessonId,
              tenantId,
            },
            update: {},
          });
        } else if (receipt.moduleId) {
          moduleEnrollment = await tx.moduleEnrollment.upsert({
            where: { studentId_moduleId: { studentId: receipt.studentId, moduleId: receipt.moduleId } },
            create: { studentId: receipt.studentId, moduleId: receipt.moduleId, tenantId, status: "ACTIVE" },
            update: { status: "ACTIVE" },
          });
        } else {
          enrollment = await tx.enrollment.upsert({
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
        }

        return {
          updatedReceipt,
          enrollment,
          lessonEnrollment,
          moduleEnrollment,
          lessonTitle: lesson?.title,
          moduleTitle: module?.title,
          courseTitle: course.title,
        };
      },
      { isolationLevel: "Serializable" }
    );

    audit("PAYMENT_APPROVE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      receiptId: result.updatedReceipt.id,
      studentId: result.updatedReceipt.studentId,
      courseId: result.updatedReceipt.courseId,
      lessonId: result.updatedReceipt.lessonId,
      enrollmentId: result.enrollment?.id ?? null,
      lessonEnrollmentId: result.lessonEnrollment?.id ?? null,
    });

    res.json({ message: "Payment approved and student enrolled", data: result });

    const receipt = result.updatedReceipt as { studentId: string; courseId: string; lessonId?: string | null; tenantId: string };
    if (receipt.lessonId) {
      Promise.all([
        prisma.user.findUnique({ where: { id: receipt.studentId }, select: { email: true } }),
        prisma.tenant.findUnique({ where: { id: receipt.tenantId }, select: { name: true } }),
      ]).then(([u, t]) => {
        if (u?.email && result.lessonTitle) {
          notifyStudentEnrollmentApproved(u.email, t?.name || "الأكاديمية", `حصة: ${result.lessonTitle} (${result.courseTitle})`);
        }
        createNotification({
          userId: receipt.studentId,
          tenantId: receipt.tenantId,
          type: "ENROLLMENT_APPROVED",
          title: "تم تفعيل اشتراكك في الحصة",
          message: `تهانينا! تم اعتماد إيصال الدفع وتفعيل اشتراكك في حصة "${result.lessonTitle || "الحصة"}".`,
          link: `/courses/${receipt.courseId}/lessons/${receipt.lessonId}`,
        });
      }).catch(() => {});
    } else if (receipt.courseId) {
      Promise.all([
        prisma.user.findUnique({ where: { id: receipt.studentId }, select: { email: true } }),
        prisma.course.findUnique({ where: { id: receipt.courseId }, select: { title: true } }),
        prisma.tenant.findUnique({ where: { id: receipt.tenantId }, select: { name: true } }),
      ]).then(([u, c, t]) => {
        if (u?.email && c) notifyStudentEnrollmentApproved(u.email, t?.name || "الأكاديمية", c.title);
        createNotification({
          userId: receipt.studentId,
          tenantId: receipt.tenantId,
          type: "ENROLLMENT_APPROVED",
          title: "تم تفعيل اشتراكك في الكورس",
          message: `تهانينا! تم اعتماد إيصال الدفع وتفعيل اشتراكك في كورس "${c?.title || "الدورة"}".`,
          link: `/courses/${receipt.courseId}`,
        });
      }).catch(() => {});
    }
  } catch (error: any) {
    if (
      error.message === "Pending receipt not found or invalid course" ||
      error.message === "Receipt student does not belong to this tenant or is suspended" ||
      error.message === "Course is not published or does not belong to this tenant" ||
      error.message === "Lesson not found or does not belong to this tenant" ||
      error.message === "Pending receipt is no longer available" ||
      error.message === "سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد." ||
      error.message === "سعر الحصة قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد."
    ) {
      res.status(404).json({ error: error.message });
      return;
    }
    // Handle Prisma serialization errors from concurrent transactions gracefully
    // instead of crashing with 500.
    if (error.code === "P2034" || error.message?.includes("could not serialize")) {
      res.status(404).json({ error: "Pending receipt is no longer available" });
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
          lesson: { select: { id: true, title: true, price: true } },
          coupon: { select: { code: true, discountType: true, discountValue: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.paymentReceipt.count({ where: { tenantId, status: "PENDING" } }),
    ]);

    const presignedReceipts = await Promise.all(receipts.map((receipt) => withPresignedReceipt(receipt)));
    res.json({ receipts: presignedReceipts, meta: paginationMeta(page, limit, total) });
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
        data: {
          status: "REJECTED",
          reviewedBy: req.user?.id || null,
          reviewedAt: new Date(),
        },
      });

      if (count === 0) return null;

      // NOTE: the coupon counter is only incremented on approval, so rejecting a
      // PENDING receipt must NOT decrement it — doing so let anyone loop
      // submit -> reject and reset an exhausted coupon back to zero.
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
      createNotification({
        userId: rec.studentId,
        tenantId: rec.tenantId,
        type: "ENROLLMENT_REJECTED",
        title: "تم رفض إيصال الاشتراك",
        message: `تم رفض إيصال التحويل لكورس "${c?.title || "الدورة"}". يرجى مراجعة بيانات التحويل وإعادة المحاولة.`,
        link: "/requests",
      });
    }).catch(() => {});
  } catch (error: any) {
    // Handle Prisma serialization errors from concurrent transactions gracefully.
    if (error.code === "P2034" || error.message?.includes("could not serialize")) {
      res.status(404).json({ error: "Pending receipt is no longer available" });
      return;
    }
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

    if (existingRefund && existingRefund.status !== "REJECTED") {
      res.status(409).json({ error: "Refund request already exists for this receipt" });
      return;
    }

    // A rejected request can be re-opened by the student instead of being
    // permanently stuck.
    const refund = existingRefund
      ? await prisma.refundRequest.update({
          where: { id: existingRefund.id },
          data: {
            status: "PENDING",
            reason: isNonEmptyString(reason) ? reason.trim() : null,
            reviewedBy: null,
            reviewedAt: null,
          },
        })
      : await prisma.refundRequest.create({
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

      const { count } = await tx.refundRequest.updateMany({
        where: { id: refundId, tenantId, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedBy: req.user?.id || null,
          reviewedAt: new Date(),
        },
      });
      if (count === 0) {
        throw new Error("Pending refund request not found");
      }

      // Mark the underlying receipt as refunded and release its coupon use.
      await tx.paymentReceipt.updateMany({
        where: { id: refund.receiptId, status: "APPROVED" },
        data: {
          status: "REFUNDED",
          reviewedBy: req.user?.id || null,
          reviewedAt: new Date(),
        },
      });

      if (refund.receipt.couponId) {
        await tx.coupon.updateMany({
          where: { id: refund.receipt.couponId, tenantId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }

      if (refund.receipt.moduleId) {
        const otherApproved = await tx.paymentReceipt.findFirst({
          where: {
            studentId: refund.receipt.studentId,
            moduleId: refund.receipt.moduleId,
            tenantId,
            status: "APPROVED",
            id: { not: refund.receiptId },
          },
          select: { id: true },
        });
        if (!otherApproved) {
          await tx.moduleEnrollment.updateMany({
            where: { studentId: refund.receipt.studentId, moduleId: refund.receipt.moduleId, tenantId },
            data: { status: "SUSPENDED" },
          });
        }
      } else if (refund.receipt.courseId) {
        // Keep the enrollment active when another approved receipt still covers
        // the same course; only the last refunded payment suspends it.
        const otherApproved = await tx.paymentReceipt.findFirst({
          where: {
            studentId: refund.receipt.studentId,
            courseId: refund.receipt.courseId,
            tenantId,
            status: "APPROVED",
            id: { not: refund.receiptId },
          },
          select: { id: true },
        });
        if (!otherApproved) {
          await tx.enrollment.updateMany({
            where: {
              studentId: refund.receipt.studentId,
              courseId: refund.receipt.courseId,
              tenantId,
            },
            data: { status: "SUSPENDED" },
          });
        }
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

export const rejectRefund = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const refundId = getParam(req, "id");
    const tenantId = getTenantId(req);

    if (!refundId || !tenantId) {
      res.status(400).json({ error: "Refund id and tenant context are required" });
      return;
    }

    const { count } = await prisma.refundRequest.updateMany({
      where: { id: refundId, tenantId, status: "PENDING" },
      data: {
        status: "REJECTED",
        reviewedBy: req.user?.id || null,
        reviewedAt: new Date(),
      },
    });

    if (count === 0) {
      res.status(404).json({ error: "Pending refund request not found" });
      return;
    }

    const refund = await prisma.refundRequest.findUniqueOrThrow({ where: { id: refundId } });

    audit("REFUND_REJECT", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      refundId: refund.id,
      receiptId: refund.receiptId,
      amount: Number(refund.amount),
    });

    res.json({ message: "Refund request rejected", refund });
  } catch (error) {
    next(error);
  }
};
