import jwt from "jsonwebtoken";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { prisma, UserRole } from "@riwaq/database";
import { env } from "../config/env";

/**
 * Bcrypt cost factor for password hashing.
 * OWASP recommends ≥ 12 for production systems.
 * Changing this only affects newly hashed values; existing hashes remain
 * verifiable since bcrypt encodes the cost factor inside the hash itself.
 */
export const BCRYPT_ROUNDS = 12;

export type AccessTokenPayload = {
  id: string;
  role: UserRole;
  tenantId: string | null;
};

type InternalTokenPayload = {
  id?: string;
  userId?: string;
  role?: UserRole;
  tenantId?: string | null;
};

export const signAccessToken = (payload: AccessTokenPayload): string => {
  const expiresIn = payload.role === "SUPER_ADMIN" ? "24h" : (env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"]);
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn,
    algorithm: "HS256",
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as InternalTokenPayload;

    const userId = decoded.id || decoded.userId;
    if (!userId || !decoded.role) return null;

    return {
      id: userId,
      role: decoded.role,
      tenantId: decoded.tenantId ?? null,
    };
  } catch {
    return null;
  }
};

export type TwoFactorAudience = "admin" | "app";

type LoginChallengeMethod = "email" | "pin";

export interface LoginChallengePayload {
  userId: string;
  audience: TwoFactorAudience;
}

const LOGIN_CHALLENGE_TTL = "10m";

/**
 * Short-lived token issued after a correct password when the email second
 * factor is enforced. It can only be used to verify/resend the login code —
 * never as a session.
 */
export const signLoginChallenge = (userId: string, audience: TwoFactorAudience, method: LoginChallengeMethod): string =>
  jwt.sign({ sub: userId, aud: `2fa:${audience}`, method }, env.JWT_SECRET, {
    expiresIn: LOGIN_CHALLENGE_TTL,
    algorithm: "HS256",
  });

export const verifyLoginChallenge = (token: string, method: LoginChallengeMethod): LoginChallengePayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    const audience =
      typeof decoded.aud === "string" && decoded.aud.startsWith("2fa:")
        ? (decoded.aud.slice(4) as TwoFactorAudience)
        : null;

    if (decoded.method !== method || !decoded.sub || !audience || (audience !== "admin" && audience !== "app")) return null;

    return { userId: decoded.sub, audience };
  } catch {
    return null;
  }
};

export type RefreshTokenParts = {
  jti: string;
  secret: string;
  token: string;
};

export const generateRefreshToken = (): RefreshTokenParts => {
  const jti = crypto.randomUUID();
  const secret = crypto.randomBytes(64).toString("hex");
  return { jti, secret, token: `${jti}:${secret}` };
};

export const parseRefreshToken = (token: string): RefreshTokenParts | null => {
  const separatorIndex = token.indexOf(":");
  if (separatorIndex <= 0 || separatorIndex === token.length - 1) {
    return null;
  }
  const jti = token.slice(0, separatorIndex);
  const secret = token.slice(separatorIndex + 1);
  if (!jti || !secret) return null;
  return { jti, secret, token };
};

// Refresh secrets are 64 random bytes. A SHA-256 digest covers the whole
// secret and avoids running the password work factor again on every login.
const digestRefreshSecret = (secret: string): string =>
  crypto.createHash("sha256").update(secret).digest("hex");

export const hashRefreshToken = async (secret: string): Promise<string> =>
  `sha256:${digestRefreshSecret(secret)}`;

export const compareRefreshToken = async (secret: string, hash: string): Promise<boolean> => {
  if (hash.startsWith("$2")) return bcrypt.compare(secret, hash);
  if (!/^sha256:[a-f0-9]{64}$/.test(hash)) return false;
  return crypto.timingSafeEqual(
    Buffer.from(digestRefreshSecret(secret), "hex"),
    Buffer.from(hash.slice("sha256:".length), "hex"),
  );
};

export const getRefreshTokenExpiryDate = (): Date => {
  const expiresInMs = msFromString(env.JWT_REFRESH_EXPIRES_IN);
  return new Date(Date.now() + expiresInMs);
};

const MS_UNITS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const msFromString = (value: string): number => {
  const match = value.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!match) {
    // Fallback to 7 days if the value is not parseable.
    return 7 * 24 * 60 * 60 * 1000;
  }
  const amount = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  return amount * (MS_UNITS[unit] || MS_UNITS.d);
};

const MAX_CONCURRENT_SESSIONS = 10;
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

export const cleanupRefreshTokens = async (): Promise<number> => {
  const now = new Date();
  // Delete both expired and revoked tokens. These can never be used for a
  // valid session, so removal is safe and cannot interfere with rotation.
  const result = await prisma.refreshToken.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: now } },
        { revokedAt: { not: null } },
      ],
    },
  });
  // Expired password-reset tokens can never be consumed again (resetPassword
  // checks expiresAt), so they are safe to prune.
  await prisma.passwordResetToken.deleteMany({
    where: { expiresAt: { lt: now } },
  });
  return result.count;
};

export const startRefreshTokenCleanup = (): void => {
  // Run once at startup (non-blocking) and then periodically.
  cleanupRefreshTokens().catch(() => {
    // Errors are silently ignored to avoid crashing the server.
  });

  setInterval(() => {
    cleanupRefreshTokens().catch(() => {
      // Ignore cleanup errors to avoid affecting active traffic.
    });
  }, CLEANUP_INTERVAL_MS);
};

const enforceSessionLimit = async (userId: string, keepTokenId: string): Promise<void> => {
  const tokens = await prisma.refreshToken.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  if (tokens.length <= MAX_CONCURRENT_SESSIONS) return;

  const toRevoke = tokens
    .slice(0, tokens.length - MAX_CONCURRENT_SESSIONS)
    .filter((token) => token.id !== keepTokenId);

  if (toRevoke.length === 0) return;

  await prisma.refreshToken.updateMany({
    where: { id: { in: toRevoke.map((token) => token.id) }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

export const createSession = async (user: {
  id: string;
  role: string;
  tenantId: string | null;
}): Promise<{ accessToken: string; refreshToken: string }> => {
  const accessToken = signAccessToken({
    id: user.id,
    role: user.role as UserRole,
    tenantId: user.tenantId,
  });
  const { jti, secret, token: refreshToken } = generateRefreshToken();
  const refreshTokenHash = await hashRefreshToken(secret);

  const tokenRecord = await prisma.refreshToken.create({
    data: {
      jti,
      tokenHash: refreshTokenHash,
      userId: user.id,
      expiresAt: getRefreshTokenExpiryDate(),
    },
  });

  await enforceSessionLimit(user.id, tokenRecord.id);

  return { accessToken, refreshToken };
};
