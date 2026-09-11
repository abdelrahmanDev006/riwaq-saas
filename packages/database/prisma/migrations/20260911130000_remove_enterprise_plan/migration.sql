-- Remove the discontinued ENTERPRISE plan from the platform.

-- Safety net: move any legacy row off ENTERPRISE before the value disappears
-- (the plan was never sold, so this is expected to affect zero rows).
UPDATE "Tenant" SET plan = 'PRO' WHERE plan = 'ENTERPRISE';
UPDATE "TenantSubscription" SET plan = 'PRO' WHERE plan = 'ENTERPRISE';
UPDATE "SubscriptionPayment" SET "requestedPlan" = 'PRO' WHERE "requestedPlan" = 'ENTERPRISE';

-- Postgres cannot drop a single enum value, so recreate the type.
ALTER TYPE "SubscriptionPlan" RENAME TO "SubscriptionPlan_old";
CREATE TYPE "SubscriptionPlan" AS ENUM ('FREE', 'BASIC', 'PRO');

ALTER TABLE "Tenant" ALTER COLUMN plan DROP DEFAULT;
ALTER TABLE "Tenant" ALTER COLUMN plan TYPE "SubscriptionPlan" USING (plan::text::"SubscriptionPlan");
ALTER TABLE "Tenant" ALTER COLUMN plan SET DEFAULT 'FREE';

ALTER TABLE "TenantSubscription" ALTER COLUMN plan DROP DEFAULT;
ALTER TABLE "TenantSubscription" ALTER COLUMN plan TYPE "SubscriptionPlan" USING (plan::text::"SubscriptionPlan");
ALTER TABLE "TenantSubscription" ALTER COLUMN plan SET DEFAULT 'FREE';

ALTER TABLE "SubscriptionPayment" ALTER COLUMN "requestedPlan" TYPE "SubscriptionPlan" USING ("requestedPlan"::text::"SubscriptionPlan");

DROP TYPE "SubscriptionPlan_old";
