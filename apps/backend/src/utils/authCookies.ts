import { Request, Response, CookieOptions } from "express";
import { env } from "../config/env";
import { getPlatformRootDomain } from "./handoff";

export const AUTH_COOKIE_NAME = "riwaq_token";
export const ADMIN_AUTH_COOKIE_NAME = "riwaq_admin_token";
export const REFRESH_COOKIE_NAME = "riwaq_refresh";
export const ADMIN_REFRESH_COOKIE_NAME = "riwaq_admin_refresh";
export const IMPERSONATION_REFRESH_JTI_COOKIE_NAME = "riwaq_impersonate_refresh_jti";

const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes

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

  const isAdminRoute = req.baseUrl.includes("/admin");
  const isAdminContext = req.headers["x-admin-context"] === "true";

  if (isAdminRoute) {
    if (req.path.includes("/login")) return bearer;
    return bearer || getCookie(req, ADMIN_AUTH_COOKIE_NAME);
  }

  if (isAdminContext) {
    return bearer || getCookie(req, ADMIN_AUTH_COOKIE_NAME) || getCookie(req, AUTH_COOKIE_NAME);
  }

  return bearer || getCookie(req, AUTH_COOKIE_NAME) || getCookie(req, ADMIN_AUTH_COOKIE_NAME);
};

export const getRefreshToken = (req: Request): string | undefined => {
  if (req.baseUrl.endsWith("/admin")) {
    return getCookie(req, ADMIN_REFRESH_COOKIE_NAME);
  }
  return getCookie(req, REFRESH_COOKIE_NAME);
};

export const setAuthCookie = (res: Response, token: string): void => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
};

export const setAdminAuthCookie = (res: Response, token: string): void => {
  res.cookie(ADMIN_AUTH_COOKIE_NAME, token, cookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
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

export const setImpersonationRefreshJtiCookie = (res: Response, jti: string): void => {
  res.cookie(IMPERSONATION_REFRESH_JTI_COOKIE_NAME, jti, cookieOptions());
};

export const getImpersonationRefreshJtiCookie = (req: Request): string | undefined => {
  return getCookie(req, IMPERSONATION_REFRESH_JTI_COOKIE_NAME);
};

export const clearImpersonationCookies = (res: Response): void => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
  res.clearCookie(IMPERSONATION_REFRESH_JTI_COOKIE_NAME, cookieOptions());
};
