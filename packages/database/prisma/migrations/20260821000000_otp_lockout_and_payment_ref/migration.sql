-- AlterTable User
ALTER TABLE "User" ADD COLUMN "emailVerifyAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "emailVerifyLockedUntil" TIMESTAMP(3);

-- AlterTable PaymentReceipt
ALTER TABLE "PaymentReceipt" ADD COLUMN "referenceNumber" TEXT;
