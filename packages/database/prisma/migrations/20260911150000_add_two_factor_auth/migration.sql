-- Two-factor authentication (TOTP) for privileged accounts.
-- The secret is stored AES-256-GCM encrypted by the application, and backup
-- codes are stored only as keyed HMAC-SHA256 digests.
ALTER TABLE "User" ADD COLUMN "totpSecret" TEXT,
ADD COLUMN "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "totpEnabledAt" TIMESTAMP(3),
ADD COLUMN "totpBackupCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "totpLastUsedStep" INTEGER;
