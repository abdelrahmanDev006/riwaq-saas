-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "paymobEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "paymobApiKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobSecretKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobPublicKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobCardIntegrationId" TEXT,
ADD COLUMN IF NOT EXISTS "paymobWalletIntegrationId" TEXT,
ADD COLUMN IF NOT EXISTS "paymobHmacSecret" TEXT;

-- AlterTable
ALTER TABLE "PaymentReceipt" ADD COLUMN IF NOT EXISTS "paymobOrderId" TEXT,
ADD COLUMN IF NOT EXISTS "paymobTransactionId" TEXT;

-- AlterTable
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "paymobEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "paymobApiKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobSecretKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobPublicKey" TEXT,
ADD COLUMN IF NOT EXISTS "paymobCardIntegrationId" TEXT,
ADD COLUMN IF NOT EXISTS "paymobWalletIntegrationId" TEXT,
ADD COLUMN IF NOT EXISTS "paymobHmacSecret" TEXT;
