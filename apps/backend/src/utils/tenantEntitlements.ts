import { prisma, SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";
import { getPlanLimits } from "../config/plans";

export function getEffectivePlan(
  plan: SubscriptionPlan,
  subscription?: { status: SubscriptionStatus; trialEndsAt: Date | null } | null,
  now = Date.now(),
): SubscriptionPlan {
  return subscription?.status === "TRIAL" && subscription.trialEndsAt && subscription.trialEndsAt.getTime() > now
    ? "ULTRA"
    : plan;
}

export async function getTenantPlanLimits(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { plan: true, subscription: { select: { status: true, trialEndsAt: true } } },
  });
  return tenant ? getPlanLimits(getEffectivePlan(tenant.plan, tenant.subscription)) : null;
}
