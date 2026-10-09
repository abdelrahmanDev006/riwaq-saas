import { prisma, SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";
import { getPlanLimits } from "../config/plans";
import { getTenantSubscriptionHealth } from "./subscriptionHealth";

/** Effective creation limits; billing identity and lifecycle never become ULTRA during a trial. */
export async function getTenantEntitlements(tenantId: string) {
  const lifecycle = await getTenantSubscriptionHealth(tenantId);
  const [tenant, subscription] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } }),
    prisma.tenantSubscription.findUnique({ where: { tenantId }, select: { status: true, trialEndsAt: true } }),
  ]);
  const billingPlan = tenant?.plan ?? SubscriptionPlan.FREE;
  const isTrialActive = subscription?.status === SubscriptionStatus.TRIAL &&
    subscription.trialEndsAt !== null && Date.now() < subscription.trialEndsAt.getTime();
  const effectivePlan = isTrialActive ? SubscriptionPlan.ULTRA : billingPlan;
  return { billingPlan, effectivePlan, isTrialActive, limits: getPlanLimits(effectivePlan), lifecycle };
}
