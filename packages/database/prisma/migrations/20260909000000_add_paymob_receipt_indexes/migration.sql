-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaymentReceipt_paymobOrderId_idx" ON "PaymentReceipt"("paymobOrderId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaymentReceipt_paymobTransactionId_idx" ON "PaymentReceipt"("paymobTransactionId");
