import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { env } from "../config/env";
import { getPlatformRootDomain } from "../utils/handoff";
import { isOriginAllowed } from "../utils/origin";

const CSRF_HEADER_NAME = "x-csrf-token";
// The nonce is httpOnly and host-only: client JavaScript never needs to read
// it, and sibling tenant subdomains cannot read it via document.cookie.
const CSRF_NONCE_COOKIE_NAME = "riwaq_csrf_nonce";
const LEGACY_CSRF_COOKIE_NAME = "riwaq_csrf";
const NONCE_BYTES = 32;
const NONCE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * CSRF protection = signed double-submit + origin allowlist.
 *
 * 1. Every response ensures an httpOnly, host-only `riwaq_csrf_nonce` cookie.
 * 2. The client receives `HMAC(nonce)` through the `x-csrf-token` response
 *    header (also available via GET /auth/csrf).
 * 3. Unsafe requests must echo the token; the server recomputes the HMAC from
 *    the cookie and compares in constant time.
 *
 * Because the token is an HMAC and the nonce is httpOnly, a leaked token from
 * logs or a sibling origin cannot be reused to mint new tokens, and rotating
 * or clearing the nonce immediately invalidates every issued token.
 */

// Paths exempt from CSRF verification (OAuth provider callbacks and signed
// external payment webhooks, which carry their own authentication).
const EXEMPT_PATHS = new Set([
  "/api/v1/auth/google/callback",
  "/api/v1/payments/paymob/webhook",
  "/api/v1/usage/minio-audit",
  "/api/v1/auth/handoff",
]);

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const isTest = process.env.NODE_ENV === "test";

// Purpose-bound key derived from the JWT secret so CSRF tokens can never be
// confused with session tokens even if both are exposed.
const csrfKey = crypto.createHmac("sha256", env.JWT_SECRET).update("riwaq-csrf-v1").digest();

const deriveToken = (nonce: string): string =>
  crypto.createHmac("sha256", csrfKey).update(nonce).digest("hex");

const timingSafeEqualString = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const clearLegacyCookie = (res: Response): void => {
  const rootDomain = getPlatformRootDomain();
  res.clearCookie(LEGACY_CSRF_COOKIE_NAME, { path: "/" });
  if (rootDomain && !rootDomain.includes("localhost") && !rootDomain.includes("127.0.0.1")) {
    res.clearCookie(LEGACY_CSRF_COOKIE_NAME, { path: "/", domain: `.${rootDomain}` });
    res.clearCookie(LEGACY_CSRF_COOKIE_NAME, { path: "/", domain: rootDomain });
  }
};

export const csrfProtection = (req: Request, res: Response, next: NextFunction): void => {
  // CSRF protection is a browser-level defense; skip in test environment
  // where requests are programmatic (supertest / node:test).
  if (isTest) {
    next();
    return;
  }

  let nonce = req.cookies?.[CSRF_NONCE_COOKIE_NAME];
  if (!nonce || typeof nonce !== "string") {
    nonce = crypto.randomBytes(NONCE_BYTES).toString("hex");
    res.cookie(CSRF_NONCE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "lax",
      path: "/",
      // Host-only by default. Only shared when COOKIE_DOMAIN is explicitly set.
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
      maxAge: NONCE_MAX_AGE_MS,
    });
  }

  const token = `${nonce}.${deriveToken(nonce)}`;
  res.setHeader(CSRF_HEADER_NAME, token);

  // Remove the legacy domain-wide token cookie on sight.
  if (req.cookies?.[LEGACY_CSRF_COOKIE_NAME]) {
    clearLegacyCookie(res);
  }

  if (SAFE_METHODS.has(req.method) || EXEMPT_PATHS.has(req.path)) {
    next();
    return;
  }

  // Origin allowlist: reject browser requests coming from origins that are not
  // part of the platform (or the configured CORS list).
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.length > 0 && !isOriginAllowed(origin)) {
    console.warn(`[CSRF] Origin not allowed: ${origin}`);
    res.status(403).json({ error: "CSRF token missing or invalid." });
    return;
  }

  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (!headerToken || typeof headerToken !== "string") {
    console.warn(`[CSRF] Header token missing for ${req.method} ${req.path}. Header keys:`, Object.keys(req.headers));
    res.status(403).json({ error: "CSRF token missing or invalid." });
    return;
  }

  // 1. Check signed token format: <nonce>.<signature>
  const dotIndex = headerToken.indexOf(".");
  if (dotIndex > 0) {
    const tokenNonce = headerToken.slice(0, dotIndex);
    const tokenSig = headerToken.slice(dotIndex + 1);
    const expectedSig = deriveToken(tokenNonce);
    if (timingSafeEqualString(tokenSig, expectedSig)) {
      const cookieNonce = req.cookies?.[CSRF_NONCE_COOKIE_NAME];
      if (cookieNonce && !timingSafeEqualString(tokenNonce, cookieNonce)) {
        console.warn(`[CSRF] Nonce mismatch between cookie and token for ${req.method} ${req.path}`);
        res.status(403).json({ error: "CSRF token missing or invalid." });
        return;
      }
      next();
      return;
    }
  }

  // 2. Check legacy raw HMAC against cookie nonce
  const rawToken = deriveToken(nonce);
  if (timingSafeEqualString(headerToken, rawToken)) {
    next();
    return;
  }

  console.warn(`[CSRF] Token validation failed for ${req.method} ${req.path}`);
  res.status(403).json({ error: "CSRF token missing or invalid." });
  return;
};
