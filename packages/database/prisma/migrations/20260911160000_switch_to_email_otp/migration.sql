-- Replace the TOTP-based second factor with email-delivered login codes.
-- The TOTP columns never held enabled factors in production (setup-only rows
-- are intentionally discarded). Email OTP stores only keyed hashes.
ALTER TABLE "User" DROP COLUMN "totpSecret",
DROP COLUMN "totpEnabled",
DROP COLUMN "totpEnabledAt",
DROP COLUMN "totpBackupCodes",
DROP COLUMN "totpLastUsedStep";

ALTER TABLE "User" ADD COLUMN "loginOtpCodeHash" TEXT,
ADD COLUMN "loginOtpExpiresAt" TIMESTAMP(3),
ADD COLUMN "loginOtpAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "loginOtpLastSentAt" TIMESTAMP(3),
ADD COLUMN "loginOtpBackupCodes" TEXT[] DEFAULT ARRAY[]::TEXT[];
