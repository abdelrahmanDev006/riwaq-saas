-- CreateTable
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "emailVerifyCode" TEXT,
ADD COLUMN "emailVerifyExpiry" TIMESTAMP(3);