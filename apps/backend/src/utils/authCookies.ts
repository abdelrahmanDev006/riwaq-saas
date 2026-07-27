import { Request, Response, CookieOptions } from "express";
import { env } from "../config/env";

export const AUTH_COOKIE_NAME = "riwaq_token";
export const ADMIN_AUTH_COOKIE_NAME = "riwaq_admin_token";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const isSecureCookie = process.env.COOKIE_SECURE === "true";

const cookieOptions = (maxAge?: number): CookieOptions => ({
  httpOnly: true,
  secure: isSecureCookie,
  sameSite: "lax",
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
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.split(" ")[1]
    : undefined;

  if (req.path.startsWith("/login") && req.baseUrl.endsWith("/admin")) {
    return bearer;
  }

  if (req.baseUrl.endsWith("/admin")) {
    return getCookie(req, ADMIN_AUTH_COOKIE_NAME) || bearer;
  }

  return getCookie(req, AUTH_COOKIE_NAME) || getCookie(req, ADMIN_AUTH_COOKIE_NAME) || bearer;
};

export const setAuthCookie = (res: Response, token: string, maxAge = WEEK_MS): void => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(maxAge));
};

export const setAdminAuthCookie = (res: Response, token: string): void => {
  res.cookie(ADMIN_AUTH_COOKIE_NAME, token, cookieOptions(WEEK_MS));
};

export const setImpersonationCookie = (res: Response, token: string): void => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(DAY_MS));
};

export const clearAuthCookie = (res: Response): void => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
};

export const clearAdminAuthCookie = (res: Response): void => {
  res.clearCookie(ADMIN_AUTH_COOKIE_NAME, cookieOptions());
};
