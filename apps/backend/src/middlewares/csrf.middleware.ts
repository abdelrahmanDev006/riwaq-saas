import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { getPlatformRootDomain } from "../utils/handoff";

const CSRF_COOKIE_NAME = "riwaq_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const TOKEN_LENGTH = 32;

/**
 * SEC-04: Double Submit Cookie CSRF Protection
 *
 * How it works:
 * 1. On every response, we set a non-httpOnly cookie with a random CSRF token
 * 2. The frontend reads this cookie and sends it back as a header (x-csrf-token)
 * 3. On state-changing requests (POST/PUT/DELETE/PATCH), we verify that the
 *    header value matches the cookie value
 *
 * Why this works:
 * - An attacker on evil.com cannot read cookies from riwaq.com (Same-Origin Policy)
 * - So they can't set the correct x-csrf-token header
 * - Combined with SameSite=lax cookies, this provides defense-in-depth
 */

// Paths exempt from CSRF verification (e.g. OAuth callbacks from external providers)
const EXEMPT_PATHS = new Set([
  "/api/v1/auth/google/callback",
]);

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const isTest = process.env.NODE_ENV === "test";

const generateToken = (): string =>
  crypto.randomBytes(TOKEN_LENGTH).toString("hex");

export const csrfProtection = (req: Request, res: Response, next: NextFunction): void => {
  // CSRF protection is a browser-level defense; skip in test environment
  // where requests are programmatic (supertest / node:test).
  if (isTest) {
    next();
    return;
  }

  const rootDomain = getPlatformRootDomain();
  const isLocal = !rootDomain || rootDomain.includes("localhost") || rootDomain.includes("127.0.0.1");
  const cookieDomain = isLocal ? undefined : `.${rootDomain}`;

  // Always ensure a CSRF cookie is set so the frontend can read it across subdomains
  let csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  if (!csrfCookie) {
    csrfCookie = generateToken();
    res.cookie(CSRF_COOKIE_NAME, csrfCookie, {
      httpOnly: false,  // Frontend needs to read this
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      ...(cookieDomain ? { domain: cookieDomain } : {}),
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
  }

  // Also expose the CSRF token via response header
  res.setHeader(CSRF_HEADER_NAME, csrfCookie);

  // Safe methods and exempt paths skip verification
  if (SAFE_METHODS.has(req.method) || EXEMPT_PATHS.has(req.path)) {
    next();
    return;
  }

  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (!headerToken || typeof headerToken !== "string") {
    res.status(403).json({ error: "CSRF token missing or invalid." });
    return;
  }

  // SEC-07: Use timing-safe comparison to prevent timing side-channel attacks
  // that could leak the token value byte-by-byte.
  const headerBuf = Buffer.from(headerToken);
  const cookieBuf = Buffer.from(csrfCookie);
  if (headerBuf.length !== cookieBuf.length || !crypto.timingSafeEqual(headerBuf, cookieBuf)) {
    res.status(403).json({ error: "CSRF token missing or invalid." });
    return;
  }

  next();
};
