import crypto from "crypto";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { LoginChallengePayload, TwoFactorAudience, signLoginChallenge } from "./authTokens";
import { sendLoginOtpEmail } from "./email";

export const LOGIN_OTP_TTL_MS = 10 * 60 * 1000;
export const LOGIN_OTP_MAX_ATTEMPTS = 5;
export const LOGIN_OTP_RESEND_COOLDOWN_MS = 60 * 1000;

const BACKUP_CODE_COUNT = 8;
// Crockford-style alphabet with ambiguous characters (0/O/1/I) removed.
const BACKUP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const deriveKey = (context: string): Buffer =>
  crypto.createHash("sha256").update(`riwaq-email-otp-v1:${context}:${env.JWT_SECRET}`).digest();

export const generateLoginOtp = (): string =>
  crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

export const hashLoginOtp = (userId: string, code: string): string =>
  crypto
    .createHmac("sha256", deriveKey("code"))
    .update(`${userId}:${(code || "").trim()}`)
    .digest("hex");

// The existing pending-factor fields hold a random login nonce and an OTP hash.
// Resends retain the nonce; a new password login replaces it. Consuming the
// stored value atomically makes both PIN and email challenges single use.
export const createLoginChallengeNonce = (): string => crypto.randomBytes(32).toString("hex");
export const bindLoginOtpHash = (nonce: string, userId: string, code: string): string =>
  `${nonce}:${hashLoginOtp(userId, code)}`;
export const matchesPendingLoginChallenge = (
  payload: LoginChallengePayload,
  user: { loginOtpCodeHash: string | null; loginOtpExpiresAt: Date | null },
): boolean => Boolean(
  user.loginOtpCodeHash?.startsWith(`${payload.nonce}:`) &&
  user.loginOtpExpiresAt && user.loginOtpExpiresAt > new Date(),
);

/**
 * Read and mutate privileged login counters while holding the user row lock. Issuance,
 * resend and conditional consumption also acquire that lock through UPDATE,
 * so an obsolete hash cannot change a replacement or consumed challenge.
 */
export const recordSuperAdminLoginFailure = async (
  userId: string,
  pending?: { hash: string; email: boolean },
) => prisma.$transaction(async tx => {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "SUPER_ADMIN" || user.deletedAt || user.isSuspended ||
      (pending && (user.loginOtpCodeHash !== pending.hash || !user.loginOtpExpiresAt || user.loginOtpExpiresAt <= new Date()))) {
    return { status: "expired" as const };
  }
  if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
    return { status: "locked" as const };
  }

  const attempts = user.loginFailedAttempts + 1;
  const otpAttempts = user.loginOtpAttempts + 1;
  const invalidateCode = Boolean(pending?.email && otpAttempts >= LOGIN_OTP_MAX_ATTEMPTS);
  await tx.user.update({
    where: { id: userId },
    data: {
      loginFailedAttempts: attempts,
      lastLoginAttempt: new Date(),
      ...(attempts >= 10 ? { loginLockedUntil: new Date(Date.now() + 30 * 60 * 1000) } : {}),
      ...(pending?.email ? { loginOtpAttempts: invalidateCode ? 0 : otpAttempts } : {}),
      ...(invalidateCode ? { loginOtpCodeHash: null, loginOtpExpiresAt: null } : {}),
    },
  });
  return { status: "recorded" as const, attempts, invalidateCode };
});

export const verifyLoginOtpHash = (userId: string, storedHash: string | null, code: string): boolean => {
  if (!storedHash || !/^\d{6}$/.test((code || "").trim())) return false;

  const candidate = Buffer.from(hashLoginOtp(userId, code), "hex");
  const stored = Buffer.from(storedHash.split(":").at(-1)!, "hex");

  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
};

export const generateBackupCodes = (count: number = BACKUP_CODE_COUNT): string[] => {
  const codes = new Set<string>();

  while (codes.size < count) {
    const bytes = crypto.randomBytes(8);
    let raw = "";
    for (let i = 0; i < 8; i++) {
      // 256 is an exact multiple of 32, so the modulo stays unbiased.
      raw += BACKUP_ALPHABET[bytes[i] % BACKUP_ALPHABET.length];
    }
    codes.add(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }

  return [...codes];
};

export const normalizeBackupCode = (code: string): string =>
  (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export const hashBackupCode = (code: string): string =>
  crypto
    .createHmac("sha256", deriveKey("backup"))
    .update(normalizeBackupCode(code))
    .digest("hex");

export const verifyAndConsumeBackupCode = (
  hashes: string[],
  code: string,
): { matched: boolean; remainingHashes: string[] } => {
  const target = Buffer.from(hashBackupCode(code), "hex");

  let matchedIndex = -1;
  for (let i = 0; i < hashes.length; i++) {
    const stored = Buffer.from(hashes[i], "hex");
    if (stored.length === target.length && crypto.timingSafeEqual(stored, target)) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex === -1) {
    return { matched: false, remainingHashes: hashes };
  }

  return { matched: true, remainingHashes: hashes.filter((_, index) => index !== matchedIndex) };
};

export const maskEmail = (email: string): string => {
  const trimmed = (email || "").trim();
  const at = trimmed.indexOf("@");

  if (at <= 0 || at === trimmed.length - 1) return "***";

  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const maskedLocal =
    local.length > 2 ? `${local[0]}***${local[local.length - 1]}` : `${local[0]}***`;

  return `${maskedLocal}@${domain}`;
};

export interface LoginOtpChallenge {
  requires2FA: true;
  method: "email";
  challengeToken: string;
  emailMasked: string;
  cooldownSeconds: number;
}

/**
 * Issues (and emails) a fresh login code when the super-admin email factor is
 * enforced. Returns null when the feature is disabled, so callers continue
 * with the normal session flow.
 */
export const issueSuperAdminLoginChallenge = async (
  user: { id: string; email: string; firstName?: string | null },
  audience: TwoFactorAudience,
): Promise<LoginOtpChallenge | null> => {
  if (!env.REQUIRE_2FA_FOR_SUPER_ADMIN) return null;

  const code = generateLoginOtp();
  const nonce = createLoginChallengeNonce();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      loginOtpCodeHash: bindLoginOtpHash(nonce, user.id, code),
      loginOtpExpiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS),
      loginOtpAttempts: 0,
      loginOtpLastSentAt: new Date(),
    },
  });

  await sendLoginOtpEmail(user.email, code, user.firstName ?? undefined);

  return {
    requires2FA: true,
    method: "email",
    challengeToken: signLoginChallenge(user.id, audience, "email", nonce),
    emailMasked: maskEmail(user.email),
    cooldownSeconds: Math.ceil(LOGIN_OTP_RESEND_COOLDOWN_MS / 1000),
  };
};
