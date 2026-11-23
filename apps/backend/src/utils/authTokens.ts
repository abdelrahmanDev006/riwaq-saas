import jwt from "jsonwebtoken";
import type { Request } from "express";
import { getRequestToken } from "./authCookies";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { prisma, UserRole } from "@riwaq/database";
import { env } from "../config/env";

/**
 * Bcrypt cost factor for password and refresh-token hashing.
 * OWASP recommends ≥ 12 for production systems.
 * Changing this only affects newly hashed values; existing hashes remain
 * verifiable since bcrypt encodes the cost factor inside the hash itself.
 */
export const BCRYPT_ROUNDS = 12;

export type AccessTokenPayload = {
  id: string;
  role: UserRole;
  tenantId: string | null;
  sessionVersion?: number;
  adminFactorVersion?: number;
  adminRefreshJti?: string;
};

type InternalTokenPayload = {
  id?: string;
  userId?: string;
  role?: UserRole;
  tenantId?: string | null;
  sessionVersion?: number;
  adminFactorVersion?: number;
  adminRefreshJti?: string;
};

export const signAccessToken = (payload: AccessTokenPayload): string => {
  const expiresIn = payload.role === "SUPER_ADMIN" ? "15m" : (env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"]);
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn,
    algorithm: "HS256",
  });
};

// jsonwebtoken otherwise attempts public-key parsing for each HMAC verification.
const accessVerificationKey = crypto.createSecretKey(Buffer.from(env.JWT_SECRET));

export const verifyAccessToken = (token: string): AccessTokenPayload | null => {
  try {
    const decoded = jwt.verify(token, accessVerificationKey, {
      algorithms: ["HS256"],
    }) as InternalTokenPayload;

    const userId = decoded.id || decoded.userId;
    if (!userId || !decoded.role) return null;

    return {
      id: userId,
      role: decoded.role,
      tenantId: decoded.tenantId ?? null,
      sessionVersion: decoded.sessionVersion,
      adminFactorVersion: decoded.adminFactorVersion,
      adminRefreshJti: decoded.adminRefreshJti,
    };
  } catch {
    return null;
  }
};

// Cache crypto only within this Request and clock second. Selecting the token
// again honours changed headers/cookies/routes; claims are never DB authority.
const requestAccessTokens = new WeakMap<Request, {
  token: string | undefined;
  second: number;
  payload: AccessTokenPayload | null;
}>();

export const verifyRequestAccessToken = (req: Request): AccessTokenPayload | null => {
  const token = getRequestToken(req);
  const second = Math.floor(Date.now() / 1000);
  const cached = requestAccessTokens.get(req);
  if (cached && cached.token === token && cached.second === second) return cached.payload;
  const payload = token ? verifyAccessToken(token) : null;
  if (payload) Object.freeze(payload);
  requestAccessTokens.set(req, { token, second, payload });
  return payload;
};

export type TwoFactorAudience = "admin" | "app";

export interface LoginChallengePayload {
  userId: string;
  audience: TwoFactorAudience;
  purpose: "email" | "pin";
  nonce: string;
}

const LOGIN_CHALLENGE_TTL = "10m";

/**
 * Short-lived token issued after a correct password for a specific login
 * factor and audience. Its nonce binds it to the pending factor in the DB;
 * it can never be used as a session.
 */
export const signLoginChallenge = (userId: string, audience: TwoFactorAudience, purpose: LoginChallengePayload["purpose"], nonce: string): string =>
  jwt.sign({ sub: userId, aud: `2fa:${audience}`, purpose, nonce }, env.JWT_SECRET, {
    expiresIn: LOGIN_CHALLENGE_TTL,
    algorithm: "HS256",
  });

export const verifyLoginChallenge = (token: string): LoginChallengePayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    const audience =
      typeof decoded.aud === "string" && decoded.aud.startsWith("2fa:")
        ? (decoded.aud.slice(4) as TwoFactorAudience)
        : null;

    if (!decoded.sub || !audience || (audience !== "admin" && audience !== "app") ||
      (decoded.purpose !== "email" && decoded.purpose !== "pin") ||
      typeof decoded.nonce !== "string" || !/^[a-f0-9]{64}$/.test(decoded.nonce)) return null;

    return { userId: decoded.sub, audience, purpose: decoded.purpose, nonce: decoded.nonce };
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

/** All credential paths use the live role/context, never a token's claimed role. */
export const hasSessionAssurance = (
  user: { role: string; sessionVersion: number },
  session: { sessionVersion?: number | null; adminFactorVersion?: number | null },
): boolean => (session.sessionVersion ?? 0) === user.sessionVersion &&
  (user.role !== "SUPER_ADMIN" || (session.adminFactorVersion === 1 && session.sessionVersion != null));

export const createSession = async (user: {
  id: string;
  role: string;
  tenantId: string | null;
  sessionVersion?: number;
}, options: { adminFactorVerified?: true } = {}): Promise<{ accessToken: string; refreshToken: string }> => {
  const result = await prisma.$transaction(async tx => {
    // Serialize issuance with role/tenant changes and check the password/factor
    // handler's snapshot before attaching assurance to the current role.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const live = await tx.user.findUnique({ where: { id: user.id } });
    if (!live || live.deletedAt || live.isSuspended || live.role !== user.role || live.tenantId !== user.tenantId ||
        (user.sessionVersion !== undefined && user.sessionVersion !== live.sessionVersion) ||
        (live.role === "SUPER_ADMIN" && !options.adminFactorVerified)) {
      throw Object.assign(new Error("Unauthorized: Sign in again and complete the required factor"), { statusCode: 401 });
    }
    const assurance = {
      sessionVersion: live.sessionVersion,
      ...(live.role === "SUPER_ADMIN" ? { adminFactorVersion: 1 } : {}),
    };
    const { jti, secret, token: refreshToken } = generateRefreshToken();
    const tokenRecord = await tx.refreshToken.create({ data: {
      jti, tokenHash: await hashRefreshToken(secret), userId: live.id,
      expiresAt: getRefreshTokenExpiryDate(), ...assurance,
    } });
    const accessToken = signAccessToken({
      id: live.id, role: live.role, tenantId: live.tenantId, ...assurance,
      ...(live.role === "SUPER_ADMIN" ? { adminRefreshJti: jti } : {}),
    });
    return { accessToken, refreshToken, tokenId: tokenRecord.id };
  });
  await enforceSessionLimit(user.id, result.tokenId);
  return { accessToken: result.accessToken, refreshToken: result.refreshToken };
};
