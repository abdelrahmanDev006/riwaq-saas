import { Request, Response, NextFunction } from "express";
import { prisma, SubscriptionPlan, BillingCycle } from "@riwaq/database";
import { getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS } from "../utils/request";
import { audit } from "../utils/audit";
import { getPlanLimits, PLAN_PRICES, TRIAL_DAYS } from "../config/plans";
import { validateReceiptImageKey } from "../utils/storage";

const VALID_PAYMENT_METHODS = ["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER"];

const planHierarchy: Record<SubscriptionPlan, number> = {
  FREE: 0,
  BASIC: 1,
  PRO: 2,
  ENTERPRISE: 3,
};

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

    if (!subscription) {
      subscription = {
        id: "",
        tenantId,
        plan: "FREE",
        status: "TRIAL",
        billingCycle: "MONTHLY",
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        currentPeriodStart: null,
        currentPeriodEnd: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        payments: []
      } as any;
    } else if (subscription.status === "TRIAL" && subscription.trialEndsAt && new Date() > new Date(subscription.trialEndsAt)) {
      subscription = await prisma.tenantSubscription.update({
        where: { tenantId },
        data: { status: "EXPIRED" },
        include: {
          payments: {
            orderBy: { createdAt: "desc" },
            take: 5
          }
        }
      });
    }

    const planLimits = getPlanLimits(subscription!.plan);

    res.json({
      subscription,
      planLimits,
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
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { receiptImageUrl, paymentMethod, requestedPlan, billingCycle, amount, senderPhone } = req.body;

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

      if (planHierarchy[requestedPlan as SubscriptionPlan] <= planHierarchy[subscription.plan] && subscription.status === "ACTIVE") {
         // if it's renewal, it might be same plan, but let's just check it's not downgrading. For now, checking if lower plan requested while active.
         // Actually requested plan higher than current rule is specified in instructions: "Check the requested plan is higher than current"
         // Let's implement strict higher plan requirement.
         if (planHierarchy[requestedPlan as SubscriptionPlan] <= planHierarchy[subscription.plan]) {
             throw new Error("لا يمكن الاشتراك في خطة أقل أو مساوية لخطتك الحالية");
         }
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
          tenantId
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
  } catch (error: any) {
    if (error.message === "يوجد طلب دفع قيد المراجعة بالفعل" || error.message === "لا يمكن الاشتراك في خطة أقل أو مساوية لخطتك الحالية") {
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

    const payments = await prisma.subscriptionPayment.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" }
    });

    res.json({ payments });
  } catch (error) {
    next(error);
  }
};
