import { prisma, SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";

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

/**
 * Calculates the exact subscription lifecycle state for a given TenantSubscription.
 */
export function calculateSubscriptionLifecycle(
  sub: {
    plan: SubscriptionPlan;
    status: SubscriptionStatus;
    trialEndsAt?: Date | null;
    currentPeriodEnd?: Date | null;
  } | null
): SubscriptionLifecycle {
  if (!sub) {
    return {
      phase: "ACTIVE",
      plan: SubscriptionPlan.FREE,
      status: SubscriptionStatus.ACTIVE,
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

  // Pure free plan that is not a trial never expires
  if (sub.plan === SubscriptionPlan.FREE && sub.status !== SubscriptionStatus.TRIAL) {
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

  const rawEndDate = sub.status === SubscriptionStatus.TRIAL
    ? (sub.trialEndsAt || sub.currentPeriodEnd)
    : (sub.currentPeriodEnd || sub.trialEndsAt);

  if (!rawEndDate) {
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
  const now = new Date();

  const diffMs = endDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  // If manually cancelled or already expired past grace
  if (sub.status === SubscriptionStatus.CANCELLED) {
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
      message: "تم إلغاء الاشتراك وتجميد خدمات الأكاديمية.",
    };
  }

  // Normal active period > 7 days remaining
  if (diffDays > WARNING_ALERT_DAYS) {
    return {
      phase: "ACTIVE",
      plan: sub.plan,
      status: sub.status,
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
      plan: sub.plan,
      status: sub.status,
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
      plan: sub.plan,
      status: sub.status,
      daysRemaining: diffDays,
      graceDaysRemaining,
      isExpiringSoon: false,
      isGracePeriod: true,
      isExpired: false,
      isFrozen: false,
      endDate,
      graceEndDate,
      message: `انتهت فترة اشتراكك. لديك مهلة سماح ${graceDaysRemaining} ${graceDaysRemaining === 1 ? "يوم" : "أيام"} متبقية لتجديد الاشتراك قبل تجميد الفيديوهات وخدمات الأكاديمية.`,
    };
  }

  // Expired and past grace period -> Frozen!
  return {
    phase: "EXPIRED",
    plan: sub.plan,
    status: SubscriptionStatus.EXPIRED,
    daysRemaining: diffDays,
    graceDaysRemaining: 0,
    isExpiringSoon: false,
    isGracePeriod: false,
    isExpired: true,
    isFrozen: true,
    endDate,
    graceEndDate,
    message: "انتهى اشتراك باقتك وانقضت مهلة السماح. تم تجميد خدمات الأكاديمية ومحاضرات الفيديو مؤقتاً حتى يتم تجديد الاشتراك.",
  };
}

/**
 * Convenience helper to fetch and check a tenant's subscription lifecycle from database.
 */
export async function getTenantSubscriptionHealth(tenantId: string): Promise<SubscriptionLifecycle> {
  const subscription = await prisma.tenantSubscription.findUnique({
    where: { tenantId },
  });

  return calculateSubscriptionLifecycle(subscription);
}
