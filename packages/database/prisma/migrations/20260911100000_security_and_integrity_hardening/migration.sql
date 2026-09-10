-- Security & integrity hardening (payment binding, durable audit trail,
-- soft-deleted courses, coupon/usage indexes, fuzzy-search indexes).

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'REFUNDED';

-- DropIndex (replaced by unique composite indexes below / by @unique)
DROP INDEX "PaymentReceipt_paymobOrderId_idx";
DROP INDEX "PaymentReceipt_paymobTransactionId_idx";
DROP INDEX "Tenant_subdomain_idx";

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "EmailJob" ADD COLUMN     "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PaymentReceipt" ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedBy" TEXT;

-- AlterTable
ALTER TABLE "RefundRequest" ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedBy" TEXT;

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "tenantId" TEXT,
    "entityId" TEXT,
    "metadata" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_createdAt_idx" ON "AuditLog"("tenantId", "createdAt");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "Coupon_courseId_idx" ON "Coupon"("courseId");
CREATE INDEX "Course_tenantId_deletedAt_idx" ON "Course"("tenantId", "deletedAt");
CREATE INDEX "EmailJob_tenantId_idx" ON "EmailJob"("tenantId");
CREATE INDEX "LessonComment_userId_idx" ON "LessonComment"("userId");
CREATE INDEX "LessonLike_userId_idx" ON "LessonLike"("userId");
CREATE UNIQUE INDEX "PaymentReceipt_tenantId_paymobOrderId_key" ON "PaymentReceipt"("tenantId", "paymobOrderId");
CREATE UNIQUE INDEX "PaymentReceipt_tenantId_paymobTransactionId_key" ON "PaymentReceipt"("tenantId", "paymobTransactionId");
CREATE INDEX "QuizResult_tenantId_createdAt_idx" ON "QuizResult"("tenantId", "createdAt");
CREATE INDEX "RefundRequest_tenantId_status_idx" ON "RefundRequest"("tenantId", "status");

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Normalize legacy NULL permissions before enforcing NOT NULL.
UPDATE "User" SET "permissions" = ARRAY[]::TEXT[] WHERE "permissions" IS NULL;
ALTER TABLE "User" ALTER COLUMN "permissions" SET NOT NULL;

-- Fuzzy-search support: the previous trigram index was dropped while queries
-- still use ILIKE '%term%' everywhere. Recreate GIN trigram indexes for the
-- columns actually searched.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Course_title_trgm_idx" ON "Course" USING GIN ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_firstName_trgm_idx" ON "User" USING GIN ("firstName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_lastName_trgm_idx" ON "User" USING GIN ("lastName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_email_trgm_idx" ON "User" USING GIN ("email" gin_trgm_ops);
