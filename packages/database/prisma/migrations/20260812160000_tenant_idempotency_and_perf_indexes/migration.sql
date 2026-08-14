-- Tenant-scoped idempotency keys (Prevents cross-tenant idempotency-key IDOR)
DROP INDEX "PaymentReceipt_idempotencyKey_key";

CREATE UNIQUE INDEX "PaymentReceipt_tenantId_idempotencyKey_key" ON "PaymentReceipt"("tenantId", "idempotencyKey");

DROP INDEX "SubscriptionPayment_idempotencyKey_key";

CREATE UNIQUE INDEX "SubscriptionPayment_tenantId_idempotencyKey_key" ON "SubscriptionPayment"("tenantId", "idempotencyKey");

-- Performance indexes for hot paths
CREATE INDEX "User_email_idx" ON "User"("email");

CREATE INDEX "User_googleId_idx" ON "User"("googleId");

CREATE INDEX "RefreshToken_expiresAt_idx" ON "RefreshToken"("expiresAt");

CREATE INDEX "RefreshToken_revokedAt_idx" ON "RefreshToken"("revokedAt");

CREATE INDEX "PaymentReceipt_status_idx" ON "PaymentReceipt"("status");

CREATE INDEX "PaymentReceipt_createdAt_idx" ON "PaymentReceipt"("createdAt");

CREATE INDEX "TenantSubscription_status_trialEndsAt_idx" ON "TenantSubscription"("status", "trialEndsAt");