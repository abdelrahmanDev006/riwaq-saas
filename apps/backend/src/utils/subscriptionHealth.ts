import { isTenantReaderActive, prisma, SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";

export type SubscriptionLifecyclePhase = "ACTIVE" | "EXPIRING_SOON" | "GRACE_PERIOD" | "EXPIRED";

export interface SubscriptionLifecycle {
  phase: SubscriptionLifecyclePhase;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  daysRemaining: number;
  graceDaysRemaining: number;
  isExpiringSoon: boolean;
  isGracePeriod: boolean;
  isExpired: boolean;
  isFrozen: boolean;
  endDate: Date | null;
  graceEndDate: Date | null;
  message: string | null;
}

export const GRACE_PERIOD_DAYS = 3;
export const WARNING_ALERT_DAYS = 7;
export const TRIAL_DURATION_DAYS = 7;

/** New students and purchases close at the billing deadline, before the admin grace period ends. */
export const acceptsNewEnrollments = (lifecycle: SubscriptionLifecycle): boolean =>
  lifecycle.phase === "ACTIVE" || lifecycle.phase === "EXPIRING_SOON";

/**
 * Calculates the exact subscription lifecycle state for a given TenantSubscription.
 */
export function calculateSubscriptionLifecycle(
  sub: {
    plan: SubscriptionPlan;
    status: SubscriptionStatus;
    trialEndsAt?: Date | null;
    currentPeriodEnd?: Date | null;
  } | null,
  tenantCreatedAt?: Date | null
): SubscriptionLifecycle {
  const now = new Date();

  // 1. If subscription is explicitly marked as EXPIRED or CANCELLED in DB
  if (sub && (sub.status === SubscriptionStatus.EXPIRED || sub.status === SubscriptionStatus.CANCELLED)) {
    const rawEnd = sub.currentPeriodEnd || sub.trialEndsAt || null;
    const endDate = rawEnd ? new Date(rawEnd) : null;
    const graceEndDate = endDate ? new Date(endDate.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000) : null;

    return {
      phase: "EXPIRED",
      plan: sub.plan,
      status: sub.status,
      daysRemaining: 0,
      graceDaysRemaining: 0,
      isExpiringSoon: false,
      isGracePeriod: false,
      isExpired: true,
      isFrozen: true,
      endDate,
      graceEndDate,
      message: sub.status === SubscriptionStatus.CANCELLED
        ? "تم إلغاء الاشتراك وتوقف التسجيل والمبيعات الجديدة. الطلاب المسجلون يحتفظون بوصولهم للمحتوى."
        : "انتهى اشتراك باقتك وانقضت مهلة السماح. توقفت المبيعات والتسجيل والتعديلات حتى التجديد. الطلاب المسجلون يحتفظون بوصولهم للمحتوى.",
    };
  }

  // 2. Determine end date
  let rawEndDate = sub?.status === SubscriptionStatus.TRIAL
    ? (sub.trialEndsAt || sub.currentPeriodEnd)
    : (sub?.currentPeriodEnd || sub?.trialEndsAt);

  // Fallback if rawEndDate is missing but we know when tenant was created
  if (!rawEndDate && tenantCreatedAt) {
    rawEndDate = new Date(new Date(tenantCreatedAt).getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000);
  }

  if (!rawEndDate) {
    // If no date can be found and no subscription exists
    if (!sub) {
      return {
        phase: "EXPIRED",
        plan: SubscriptionPlan.FREE,
        status: SubscriptionStatus.EXPIRED,
        daysRemaining: 0,
        graceDaysRemaining: 0,
        isExpiringSoon: false,
        isGracePeriod: false,
        isExpired: true,
        isFrozen: true,
        endDate: null,
        graceEndDate: null,
        message: "لا يوجد اشتراك نشط لهذه الأكاديمية. يرجى تفعيل الباقة للاستمرار.",
      };
    }

    return {
      phase: "ACTIVE",
      plan: sub.plan,
      status: sub.status,
      daysRemaining: 9999,
      graceDaysRemaining: 0,
      isExpiringSoon: false,
      isGracePeriod: false,
      isExpired: false,
      isFrozen: false,
      endDate: null,
      graceEndDate: null,
      message: null,
    };
  }

  const endDate = new Date(rawEndDate);
  const graceEndDate = new Date(endDate.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);

  const diffMs = endDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const plan = sub?.plan || SubscriptionPlan.FREE;
  const status = sub?.status || SubscriptionStatus.TRIAL;

  // Normal active period > 7 days remaining
  if (diffDays > WARNING_ALERT_DAYS) {
    return {
      phase: "ACTIVE",
      plan,
      status,
      daysRemaining: diffDays,
      graceDaysRemaining: 0,
      isExpiringSoon: false,
      isGracePeriod: false,
      isExpired: false,
      isFrozen: false,
      endDate,
      graceEndDate,
      message: null,
    };
  }

  // Expiring Soon (1 to 7 days before expiration)
  if (diffDays > 0) {
    return {
      phase: "EXPIRING_SOON",
      plan,
      status,
      daysRemaining: diffDays,
      graceDaysRemaining: 0,
      isExpiringSoon: true,
      isGracePeriod: false,
      isExpired: false,
      isFrozen: false,
      endDate,
      graceEndDate,
      message: `متبقي ${diffDays} ${diffDays === 1 ? "يوم واحد" : diffDays === 2 ? "يومان" : "أيام"} على انتهاء اشتراك باقتك. يرجى التجديد لضمان استمرار خدمات الأكاديمية دون انقطاع.`,
    };
  }

  // Grace Period (Up to 3 days after expiration date)
  if (now <= graceEndDate) {
    const graceDiffMs = graceEndDate.getTime() - now.getTime();
    const graceDaysRemaining = Math.max(1, Math.ceil(graceDiffMs / (1000 * 60 * 60 * 24)));
    return {
      phase: "GRACE_PERIOD",
      plan,
      status,
      daysRemaining: diffDays,
      graceDaysRemaining,
      isExpiringSoon: false,
      isGracePeriod: true,
      isExpired: false,
      isFrozen: false,
      endDate,
      graceEndDate,
      message: `انتهت فترة اشتراكك وتوقف تسجيل الطلاب والمبيعات الجديدة. لديك مهلة سماح ${graceDaysRemaining} ${graceDaysRemaining === 1 ? "يوم" : "أيام"} متبقية لتجديد الاشتراك قبل إيقاف تعديلات الأكاديمية. الطلاب المسجلون يحتفظون بوصولهم.`,
    };
  }

  // Expired and past grace period -> Frozen!
  return {
    phase: "EXPIRED",
    plan,
    status: SubscriptionStatus.EXPIRED,
    daysRemaining: diffDays,
    graceDaysRemaining: 0,
    isExpiringSoon: false,
    isGracePeriod: false,
    isExpired: true,
    isFrozen: true,
    endDate,
    graceEndDate,
    message: "انتهى اشتراك باقتك وانقضت مهلة السماح. توقفت المبيعات والتسجيل والتعديلات حتى التجديد. الطلاب المسجلون يحتفظون بوصولهم للمحتوى.",
  };
}

/**
 * Convenience helper to fetch and check a tenant's subscription lifecycle from database.
 */
export async function getTenantSubscriptionHealth(tenantId: string): Promise<SubscriptionLifecycle> {
  const [subscription, tenant] = await Promise.all([
    prisma.tenantSubscription.findUnique({
      where: { tenantId },
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { createdAt: true, plan: true },
    }),
  ]);

  let activeSub = subscription;

  // If no subscription row exists, create one tethered to the tenant's registration date
  if (!activeSub && tenant) {
    const trialEndsAt = new Date(tenant.createdAt.getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000);
    const graceCutoff = new Date(trialEndsAt.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
    const isPastGrace = Date.now() > graceCutoff.getTime();
    if (isTenantReaderActive()) {
      return calculateSubscriptionLifecycle({
        plan: tenant.plan || "FREE",
        status: isPastGrace ? SubscriptionStatus.EXPIRED : SubscriptionStatus.TRIAL,
        trialEndsAt,
      }, tenant.createdAt);
    }


    try {
      activeSub = await prisma.tenantSubscription.create({
        data: {
          tenantId,
          plan: tenant.plan || "FREE",
          status: isPastGrace ? SubscriptionStatus.EXPIRED : SubscriptionStatus.TRIAL,
          billingCycle: "MONTHLY",
          trialEndsAt,
        },
      });
    } catch {
      // Ignore unique collision if created concurrently
      activeSub = await prisma.tenantSubscription.findUnique({ where: { tenantId } });
    }
  }

  const lifecycle = calculateSubscriptionLifecycle(activeSub, tenant?.createdAt);

  // Synchronize DB status if lifecycle is frozen but DB record still says TRIAL or ACTIVE
  if (
    !isTenantReaderActive() &&
    lifecycle.isFrozen &&
    activeSub &&
    activeSub.status !== SubscriptionStatus.EXPIRED &&
    activeSub.status !== SubscriptionStatus.CANCELLED
  ) {
    prisma.tenantSubscription
      .update({
        where: { id: activeSub.id },
        data: { status: SubscriptionStatus.EXPIRED },
      })
      .catch(() => {});
  }

  return lifecycle;
}
