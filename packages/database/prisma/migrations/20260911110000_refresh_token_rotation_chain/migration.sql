-- Track refresh-token rotation chains so reuse detection can distinguish a
-- stolen rotated token from a legitimate revocation (session cap, logout,
-- password change).
ALTER TABLE "RefreshToken" ADD COLUMN "replacedByJti" TEXT;
