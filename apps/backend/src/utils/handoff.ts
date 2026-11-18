import crypto from "crypto";
import { env } from "../config/env";

export const getPlatformRootDomain = (): string => {
  const custom = env.ROOT_DOMAIN;
  if (custom) return custom.split(":")[0];
  const fe = env.FRONTEND_URL || (env.NODE_ENV === "production" ? "https://riwaq-academy.org" : "http://localhost:3000");
  try {
    const host = new URL(fe).hostname;
    const parts = host.split(".");
    if (parts.length > 2) return parts.slice(-2).join(".");
    return host;
  } catch {
    return "riwaq-academy.org";
  }
};

/**
 * Ephemeral in-memory store for cross-subdomain handoff codes.
 *
 * When a teacher registers/logs in on the root domain and needs to be
 * redirected to their academy subdomain, we mint a short-lived opaque code
 * instead of putting the JWT directly in the URL.  The academy frontend
 * redeems the code via POST /auth/handoff to receive the real tokens.
 *
 * Codes are single-use and expire after 60 seconds.
 */

interface HandoffEntry {
  accessToken: string;
  refreshToken: string;
  role: string;
  firstName: string;
  subdomain?: string;
  expiresAt: number;
  isImpersonation?: boolean;
}

const store = new Map<string, HandoffEntry>();

const CODE_TTL_MS = 60_000; // 60 seconds
const CLEANUP_INTERVAL_MS = 30_000; // cleanup every 30s

// Periodic cleanup of expired codes
setInterval(() => {
  const now = Date.now();
  for (const [code, entry] of store) {
    if (entry.expiresAt <= now) store.delete(code);
  }
}, CLEANUP_INTERVAL_MS).unref();

/**
 * Create a one-time handoff code that wraps the given session tokens.
 */
export const createHandoffCode = (
  accessToken: string,
  refreshToken: string,
  role: string,
  firstName: string,
  subdomain?: string,
  isImpersonation?: boolean,
): string => {
  const code = crypto.randomBytes(32).toString("hex");
  store.set(code, {
    accessToken,
    refreshToken,
    role,
    firstName,
    subdomain,
    expiresAt: Date.now() + CODE_TTL_MS,
    isImpersonation: Boolean(isImpersonation),
  });
  return code;
};

/**
 * Redeem (consume) a handoff code.  Returns the session tokens if the
 * code is valid and has not expired, otherwise returns null.
 */
export const redeemHandoffCode = (code: string): HandoffEntry | null => {
  const entry = store.get(code);
  if (!entry) return null;

  // Always delete — single use
  store.delete(code);

  if (entry.expiresAt <= Date.now()) return null;
  return entry;
};
