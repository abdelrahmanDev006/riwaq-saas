-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN "paymobEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "paymobApiKey" TEXT,
ADD COLUMN "paymobSecretKey" TEXT,
ADD COLUMN "paymobPublicKey" TEXT,
ADD COLUMN "paymobCardIntegrationId" TEXT,
ADD COLUMN "paymobWalletIntegrationId" TEXT,
ADD COLUMN "paymobHmacSecret" TEXT;

-- AlterTable
ALTER TABLE "PaymentReceipt" ADD COLUMN "paymobOrderId" TEXT,
ADD COLUMN "paymobTransactionId" TEXT;

-- AlterTable
ALTER TABLE "PlatformSettings" ADD COLUMN "paymobEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "paymobApiKey" TEXT,
ADD COLUMN "paymobSecretKey" TEXT,
ADD COLUMN "paymobPublicKey" TEXT,
ADD COLUMN "paymobCardIntegrationId" TEXT,
ADD COLUMN "paymobWalletIntegrationId" TEXT,
ADD COLUMN "paymobHmacSecret" TEXT;
