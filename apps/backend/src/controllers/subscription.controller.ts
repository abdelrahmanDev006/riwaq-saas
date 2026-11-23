import { verifyReceiptUpload } from "../utils/uploadVerification";
import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { Request, Response, NextFunction } from "express";
import { prisma, SubscriptionPlan, BillingCycle } from "@riwaq/database";
import { getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, getPagination, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";
import { withPresignedReceipt } from "../utils/presign";
import { PLAN_PRICES, TRIAL_DAYS, planHierarchy } from "../config/plans";
import { validateReceiptImageKey } from "../utils/storage";
import { env } from "../config/env";
import { notifyAdminNewSubscription } from "../utils/email";
import { calculateSubscriptionLifecycle } from "../utils/subscriptionHealth";

const VALID_PAYMENT_METHODS = ["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER"];


export const getSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    let subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          take: 5
        }
      }
    });

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { createdAt: true, plan: true }
    });

    if (!subscription && tenant) {
      const trialEndsAt = new Date(tenant.createdAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
      const isPastGrace = Date.now() > (trialEndsAt.getTime() + 3 * 24 * 60 * 60 * 1000);

      subscription = await prisma.tenantSubscription.create({
        data: {
          tenantId,
          plan: tenant.plan || "FREE",
          status: isPastGrace ? "EXPIRED" : "TRIAL",
          billingCycle: "MONTHLY",
          trialEndsAt,
        },
        include: {
          payments: {
            orderBy: { createdAt: "desc" },
            take: 5
          }
        }
      });
    }

    const lifecycle = calculateSubscriptionLifecycle(subscription, tenant?.createdAt);

    if (lifecycle.isFrozen && subscription && subscription.status !== "EXPIRED" && subscription.status !== "CANCELLED") {
      prisma.tenantSubscription.update({
        where: { id: subscription.id },
        data: { status: "EXPIRED" }
      }).catch(() => {});
      subscription.status = "EXPIRED" as any;
    }

    const entitlements = await getTenantEntitlements(tenantId);
    const planLimits = entitlements.limits;

    res.json({
      subscription,
      lifecycle,
      planLimits,
      effectivePlan: entitlements.effectivePlan,
      isTrialActive: entitlements.isTrialActive,
      planPrices: PLAN_PRICES
    });
  } catch (error) {
    next(error);
  }
};

export const getPlatformPaymentSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });

    res.json({
      settings: {
        vodafoneCashNumber: settings?.vodafoneCashNumber || null,
        instaPayId: settings?.instaPayId || null,
        paymentInstructions: settings?.paymentInstructions || "يرجى تحويل المبلغ المطلوب إلى أحد الحسابات الموضحة وإرفاق صورة الإيصال."
      }
    });
  } catch (error) {
    next(error);
  }
};

export const submitSubscriptionPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const { amount, receiptImageUrl, paymentMethod, requestedPlan, billingCycle, senderPhone, idempotencyKey } = req.body;

    if (!tenantId || !amount || !receiptImageUrl || !paymentMethod || !requestedPlan || !billingCycle || !idempotencyKey) {
      res.status(400).json({ error: "جميع الحقول متطلبة بما فيها مفتاح عدم التكرار (idempotencyKey)" });
      return;
    }

    const existingPayment = await prisma.subscriptionPayment.findFirst({
      where: { idempotencyKey: idempotencyKey.trim(), tenantId }
    });
    
    if (existingPayment) {
      res.status(200).json({ message: "تم إرسال الإيصال بنجاح", payment: existingPayment });
      return;
    }

    if (!isNonEmptyString(receiptImageUrl) || !isNonEmptyString(requestedPlan) || !isNonEmptyString(billingCycle) || amount === undefined) {
      res.status(400).json({ error: "جميع الحقول مطلوبة" });
      return;
    }

    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: "طريقة دفع غير صالحة" });
      return;
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      res.status(400).json({ error: "المبلغ غير صحيح" });
      return;
    }

    if (isNonEmptyString(senderPhone) && !isWithinMaxLength(senderPhone, LENGTH_LIMITS.senderPhone)) {
      res.status(400).json({ error: "رقم المرسل يتجاوز الحد الأقصى" });
      return;
    }

    const receiptValidation = validateReceiptImageKey(receiptImageUrl, tenantId);
    if (!receiptValidation.valid) {
      res.status(400).json({ error: receiptValidation.error });
      return;
    }

    const planPrices = PLAN_PRICES[requestedPlan as string];
    if (!planPrices) {
      res.status(400).json({ error: "الخطة المطلوبة غير صالحة" });
      return;
    }
    const expectedAmount = billingCycle === "YEARLY" ? planPrices.yearly : planPrices.monthly;
    
    if (parsedAmount !== expectedAmount) {
      res.status(400).json({ error: `المبلغ المطلوب هو ${expectedAmount}` });
      return;
    }

    const proof = await verifyReceiptUpload(receiptImageUrl.trim(), { tenantId, userId: req.user!.id });
    if (!proof.ok) {
      res.status(proof.status).json({ error: proof.error });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      let subscription = await tx.tenantSubscription.findUnique({
        where: { tenantId }
      });

      if (!subscription) {
        subscription = await tx.tenantSubscription.create({
          data: {
            tenantId,
            plan: "FREE",
            status: "ACTIVE",
            billingCycle: "MONTHLY",
          }
        });
      }

      const lifecycle = calculateSubscriptionLifecycle(subscription);

      // Only disallow downgrade if the subscription is actively running with more than 7 days remaining
      if (
        subscription.status === "ACTIVE" &&
        !lifecycle.isExpiringSoon &&
        !lifecycle.isGracePeriod &&
        !lifecycle.isExpired &&
        planHierarchy[requestedPlan as SubscriptionPlan] < planHierarchy[subscription.plan]
      ) {
        throw new Error("لا يمكن تخفيض الباقة أثناء سريان الاشتراك الحالي. يمكنك تجديد باقتك الحالية أو الترقية لباقة أعلى.");
      }

      // SEC-02: Prevent receipt image reuse across subscription payments.
      const duplicateImage = await tx.subscriptionPayment.findFirst({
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

      const pendingPayment = await tx.subscriptionPayment.findFirst({
        where: {
          subscriptionId: subscription.id,
          status: "PENDING"
        }
      });

      if (pendingPayment) {
        throw new Error("يوجد طلب دفع قيد المراجعة بالفعل");
      }

      const payment = await tx.subscriptionPayment.create({
        data: {
          amount: parsedAmount,
          receiptImageUrl: receiptImageUrl.trim(),
          paymentMethod: paymentMethod.trim(),
          requestedPlan: requestedPlan as SubscriptionPlan,
          billingCycle: billingCycle as BillingCycle,
          senderPhone: isNonEmptyString(senderPhone) ? senderPhone.trim() : null,
          status: "PENDING",
          subscriptionId: subscription.id,
          tenantId,
          idempotencyKey: idempotencyKey.trim()
        }
      });

      return payment;
    }, { isolationLevel: "Serializable" });

    audit("SUBSCRIPTION_PAYMENT_SUBMIT", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      paymentId: result.id,
      requestedPlan,
      amount: parsedAmount
    });

    res.status(201).json({ message: "تم إرسال الإيصال بنجاح", payment: result });

    // Fire-and-forget: notify platform Super Admin of new subscription payment request
    Promise.all([
      prisma.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { email: true } }),
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
      prisma.user.findUnique({ where: { id: req.user?.id }, select: { firstName: true, lastName: true } }),
    ]).then(([superAdmins, tenant, teacher]) => {
      const adminEmails = new Set<string>();
      if (env.SUPER_ADMIN_EMAIL) adminEmails.add(env.SUPER_ADMIN_EMAIL);
      superAdmins.forEach(sa => { if (sa.email) adminEmails.add(sa.email); });
      
      const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() : "معلم";
      const academyName = tenant?.name || "الأكاديمية";

      for (const adminEmail of adminEmails) {
        notifyAdminNewSubscription(
          adminEmail,
          teacherName,
          academyName,
          requestedPlan,
          billingCycle,
          parsedAmount
        );
      }
    }).catch(() => {});
  } catch (error: any) {
    if (error.code === "P2034") {
      res.status(409).json({ error: "حدث تعارض أثناء معالجة الدفع. يرجى المحاولة مرة أخرى." });
      return;
    }
    // Idempotency race: a concurrent retry won the unique constraint. Return the
    // payment it created instead of surfacing a 500 to the client.
    if (error.code === "P2002") {
      const requestTenantId = getTenantId(req);
      const requestIdempotencyKey =
        typeof req.body?.idempotencyKey === "string" ? req.body.idempotencyKey.trim() : null;
      if (requestTenantId && requestIdempotencyKey) {
        const existing = await prisma.subscriptionPayment.findFirst({
          where: { tenantId: requestTenantId, idempotencyKey: requestIdempotencyKey },
        });
        if (existing) {
          res.status(200).json({ message: "تم إرسال الإيصال بنجاح", payment: existing });
          return;
        }
      }
    }
    if (error.message === "DUPLICATE_RECEIPT_IMAGE") {
      res.status(409).json({ error: "هذا الإيصال مُستخدم بالفعل في عملية دفع أخرى. يرجى رفع إيصال جديد." });
      return;
    }
    if (error.message === "يوجد طلب دفع قيد المراجعة بالفعل" || error.message?.startsWith("لا يمكن تخفيض الباقة")) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
};

export const getSubscriptionPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);

    const [payments, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.subscriptionPayment.count({ where: { tenantId } }),
    ]);

    const presignedPayments = await Promise.all(payments.map((payment) => withPresignedReceipt(payment)));
    res.json({ payments: presignedPayments, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};
