import { isTenantReaderActive, prisma, SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";
import { getPlanLimits } from "../config/plans";
import { getTenantSubscriptionHealth } from "./subscriptionHealth";

export function getPlanEntitlements(
  billingPlan: SubscriptionPlan,
  subscription: { status: SubscriptionStatus; trialEndsAt: Date | null } | null,
) {
  const isTrialActive = subscription?.status === SubscriptionStatus.TRIAL &&
    subscription.trialEndsAt !== null && Date.now() < subscription.trialEndsAt.getTime();
  const effectivePlan = isTrialActive ? SubscriptionPlan.ULTRA : billingPlan;
  return { billingPlan, effectivePlan, isTrialActive, limits: getPlanLimits(effectivePlan) };
}

/** Effective creation limits; billing identity and lifecycle never become ULTRA during a trial. */
export async function getTenantEntitlements(tenantId: string) {
  const [lifecycle, tenant, subscription] = await Promise.all([
    getTenantSubscriptionHealth(tenantId),
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } }),
    prisma.tenantSubscription.findUnique({ where: { tenantId }, select: { status: true, trialEndsAt: true } }),
  ]);
  const effectiveSubscription = subscription ?? (isTenantReaderActive() && tenant
    ? { status: lifecycle.status, trialEndsAt: lifecycle.endDate }
    : null);
  return { ...getPlanEntitlements(tenant?.plan ?? SubscriptionPlan.FREE, effectiveSubscription), lifecycle };
}
