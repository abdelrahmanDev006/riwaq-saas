import { Request, Response, CookieOptions } from "express";
import { env } from "../config/env";
import { getPlatformRootDomain } from "./handoff";

export const AUTH_COOKIE_NAME = "riwaq_token";
export const ADMIN_AUTH_COOKIE_NAME = "riwaq_admin_token";
export const REFRESH_COOKIE_NAME = "riwaq_refresh";
export const ADMIN_REFRESH_COOKIE_NAME = "riwaq_admin_refresh";
export const IMPERSONATION_REFRESH_JTI_COOKIE_NAME = "riwaq_impersonate_refresh_jti";

// Parse JWT_ACCESS_EXPIRES_IN (e.g. "15m", "4h") into milliseconds for the
// cookie maxAge so they expire in sync.  Falls back to 15 minutes.
const parseAccessTokenMaxAge = (): number => {
  const raw = process.env.JWT_ACCESS_EXPIRES_IN || "15m";
  const match = raw.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!match) return 15 * 60 * 1000;
  const amount = parseInt(match[1], 10);
  const unit: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * (unit[match[2].toLowerCase()] || 60_000);
};

const ACCESS_TOKEN_MAX_AGE_MS = parseAccessTokenMaxAge();
const ADMIN_ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000; // Match the administrative access token TTL

const cookieOptions = (maxAge?: number): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: "/",
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  ...(maxAge ? { maxAge } : {}),
});

export const getCookie = (req: Request, name: string): string | undefined => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;

  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
};

export const getRequestToken = (req: Request): string | undefined => {
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : undefined;

  const isAdminRoute = /^\/(?:api\/v1\/)?admin(?:\/|\?|$)/.test(req.originalUrl);
  const origin = req.headers.origin;
  const adminBrowser = isAdminPortalOrigin(origin);
  if (isAdminRoute) {
    if (origin && !adminBrowser) return undefined;
    if (req.path.includes("/login")) return bearer;
    return bearer || getCookie(req, ADMIN_AUTH_COOKIE_NAME);
  }

  // Shared endpoints such as support can select the admin cookie only for the
  // administration frontend. Regular browser requests stay in their own session.
  if (adminBrowser && req.headers["x-admin-context"] === "true") {
    return bearer || getCookie(req, ADMIN_AUTH_COOKIE_NAME);
  }
  return bearer || getCookie(req, AUTH_COOKIE_NAME);
};

export const isAdminPortalOrigin = (origin: string | undefined): boolean => {
  if (origin === `https://admin.${getPlatformRootDomain()}`) return true;
  return env.IS_EXPLICIT_DEV_OR_TEST && /^https?:\/\/(?:admin\.localhost|localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin || "");
};

export const getRefreshToken = (req: Request): string | undefined => {
  const headerToken = req.headers["x-refresh-token"] as string | undefined;
  const bodyToken = (req.body && typeof req.body.refreshToken === "string") ? req.body.refreshToken : undefined;
  if (req.baseUrl.endsWith("/admin")) {
    return headerToken || bodyToken || req.cookies?.riwaq_admin_refresh || getCookie(req, ADMIN_REFRESH_COOKIE_NAME);
  }
  return headerToken || bodyToken || req.cookies?.riwaq_refresh || getCookie(req, REFRESH_COOKIE_NAME);
};

export const setAuthCookie = (res: Response, token: string): void => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
};

export const setAdminAuthCookie = (res: Response, token: string): void => {
  res.cookie(ADMIN_AUTH_COOKIE_NAME, token, cookieOptions(ADMIN_ACCESS_TOKEN_MAX_AGE_MS));
};

export const setImpersonationCookie = (res: Response, token: string): void => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
};

export const setImpersonationRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, token, cookieOptions(env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS));
};

export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, token, cookieOptions(env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS));
};

export const setAdminRefreshCookie = (res: Response, token: string): void => {
  res.cookie(ADMIN_REFRESH_COOKIE_NAME, token, cookieOptions(env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS));
};

export const clearAuthCookie = (res: Response): void => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
  res.clearCookie(IMPERSONATION_REFRESH_JTI_COOKIE_NAME, cookieOptions());

  const rootDomain = getPlatformRootDomain();
  if (rootDomain && !rootDomain.includes("localhost") && !rootDomain.includes("127.0.0.1")) {
    res.clearCookie(AUTH_COOKIE_NAME, { ...cookieOptions(), domain: `.${rootDomain}` });
    res.clearCookie(REFRESH_COOKIE_NAME, { ...cookieOptions(), domain: `.${rootDomain}` });
    res.clearCookie(AUTH_COOKIE_NAME, { ...cookieOptions(), domain: rootDomain });
    res.clearCookie(REFRESH_COOKIE_NAME, { ...cookieOptions(), domain: rootDomain });
  }
};

export const clearAdminAuthCookie = (res: Response): void => {
  res.clearCookie(ADMIN_AUTH_COOKIE_NAME, cookieOptions());
  res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, cookieOptions());

  const rootDomain = getPlatformRootDomain();
  if (rootDomain && !rootDomain.includes("localhost") && !rootDomain.includes("127.0.0.1")) {
    res.clearCookie(ADMIN_AUTH_COOKIE_NAME, { ...cookieOptions(), domain: `.${rootDomain}` });
    res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, { ...cookieOptions(), domain: `.${rootDomain}` });
    res.clearCookie(ADMIN_AUTH_COOKIE_NAME, { ...cookieOptions(), domain: rootDomain });
    res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, { ...cookieOptions(), domain: rootDomain });
  }
};

/**
 * Purge legacy domain-wide auth cookies written by earlier deployments where
 * COOKIE_DOMAIN was set to the root domain. Those cookies can shadow the new
 * host-only cookies (browsers do not guarantee which same-name cookie is sent
 * first), which causes ghost/wrong sessions after an upgrade. Clearing them is
 * harmless once only host-only cookies remain.
 */
export const purgeLegacyAuthCookies = (res: Response): void => {
  const rootDomain = getPlatformRootDomain();
  if (!rootDomain || rootDomain.includes("localhost") || rootDomain.includes("127.0.0.1")) return;

  const names = [AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME, ADMIN_AUTH_COOKIE_NAME, ADMIN_REFRESH_COOKIE_NAME];
  for (const name of names) {
    res.clearCookie(name, { path: "/", domain: `.${rootDomain}` });
    res.clearCookie(name, { path: "/", domain: rootDomain });
  }
};

export const setImpersonationRefreshJtiCookie = (res: Response, jti: string): void => {
  res.cookie(IMPERSONATION_REFRESH_JTI_COOKIE_NAME, jti, cookieOptions());
};

export const getImpersonationRefreshJtiCookie = (req: Request): string | undefined => {
  return getCookie(req, IMPERSONATION_REFRESH_JTI_COOKIE_NAME);
};

export const clearImpersonationCookies = (req: Request, res: Response): void => {
  const jti = getImpersonationRefreshJtiCookie(req);
  const refresh = getCookie(req, REFRESH_COOKIE_NAME);
  if (jti && refresh?.startsWith(`${jti}:`)) {
    res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
    res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
  }
  res.clearCookie(IMPERSONATION_REFRESH_JTI_COOKIE_NAME, cookieOptions());
};
