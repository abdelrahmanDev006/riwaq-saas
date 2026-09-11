import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { resolveGoogleUser } from "./google.controller";
import { clearAdminAuthCookie, setAuthCookie, setRefreshCookie } from "../utils/authCookies";
import { createSession } from "../utils/authTokens";
import { audit } from "../utils/audit";
import { createHandoffCode } from "../utils/handoff";

const STATE_TTL_SECONDS = 300; // 5 minutes
const OAUTH_STATE_COOKIE = "riwaq_oauth_state";

const frontendUrl = (): string => env.FRONTEND_URL || "https://riwaq-academy.org";

const getPlatformRootDomain = (customHost?: string): string => {
  if (customHost) {
    const cleanHost = customHost.split(":")[0];
    if (cleanHost === "localhost" || cleanHost === "127.0.0.1") return cleanHost;
    const parts = cleanHost.split(".");
    if (parts.length >= 2) {
      return parts.slice(-2).join(".");
    }
    return cleanHost;
  }
  if (env.ROOT_DOMAIN) return env.ROOT_DOMAIN.split(":")[0];
  if (env.FRONTEND_URL) {
    try {
      const h = new URL(env.FRONTEND_URL).hostname;
      if (h && h !== "localhost" && h !== "127.0.0.1") return h;
    } catch {}
  }
  return "riwaq-academy.org";
};

/**
 * Restrict open redirects to the platform's own frontend origins only:
 * the exact frontend host, its subdomains, and localhost during development.
 */
export const sanitizeRedirectTo = (raw: string | null | undefined, fallback: string): string => {
  if (!raw || typeof raw !== "string" || raw.length > 512) return fallback;
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return fallback;
    const host = u.hostname;
    const isLocal = host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
    // Loopback redirects are only ever legitimate in explicit development/test.
    if (isLocal) return env.IS_EXPLICIT_DEV_OR_TEST ? raw : fallback;

    const rootDomain = getPlatformRootDomain();
    if (host === rootDomain || host.endsWith(`.${rootDomain}`)) return raw;

    // Only allow nip.io if the configured root domain itself is explicitly a nip.io domain
    if (rootDomain.endsWith("nip.io") && (host === "nip.io" || host.endsWith(".nip.io"))) {
      return raw;
    }

    if (fallback) {
      const fe = new URL(fallback);
      if (host === fe.hostname || host.endsWith(`.${fe.hostname}`)) return raw;
    }
  } catch {
    return fallback;
  }
  return fallback;
};

interface OAuthState {
  r: string; // sanitized redirect target
  t?: string; // tenant subdomain (students)
  s?: string; // academy subdomain (new teacher registration)
  a?: string; // academy name (new teacher registration)
  n?: string; // state nonce bound to the browser cookie
}

const getGoogleRedirectUri = (req: Request): string => {
  // Outside explicit dev/test, never derive the redirect URI from client
  // headers — only the configured value may be used.
  if (!env.IS_EXPLICIT_DEV_OR_TEST) {
    return env.GOOGLE_REDIRECT_URI;
  }
  if (env.GOOGLE_REDIRECT_URI && !env.GOOGLE_REDIRECT_URI.includes("localhost")) {
    return env.GOOGLE_REDIRECT_URI;
  }
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (env.NODE_ENV === "production" ? "https" : "http");
  if (typeof host === "string" && !host.includes("localhost") && !host.includes("127.0.0.1")) {
    return `${proto}://${host}/api/v1/auth/google/callback`;
  }
  return env.GOOGLE_REDIRECT_URI;
};

/**
 * GET /auth/google/start?redirect_to=&tenant=&subdomain=&academyName=
 *
 * Begins the server-side Google authorization code flow. A single Google-side
 * redirect URI (the API's root domain) means tenant subdomains never need
 * per-origin configuration — production scales without console edits.
 */
export const googleOAuthStart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const fallback = frontendUrl() || "https://riwaq-academy.org";
    const redirectUri = getGoogleRedirectUri(req);
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !redirectUri) {
      res.status(503).json({ error: "Google Sign-In is not configured." });
      return;
    }

    const state: OAuthState = {
      r: sanitizeRedirectTo(String(req.query.redirect_to || ""), fallback),
      // Bind the signed state to this browser: an attacker who obtains a state
      // token cannot replay it from another browser session.
      n: crypto.randomBytes(24).toString("hex"),
    };
    if (typeof req.query.tenant === "string" && req.query.tenant) state.t = req.query.tenant;
    if (typeof req.query.subdomain === "string" && req.query.subdomain) state.s = req.query.subdomain;
    if (typeof req.query.academyName === "string" && req.query.academyName) state.a = req.query.academyName;

    const signedState = jwt.sign(state, env.JWT_SECRET, { expiresIn: STATE_TTL_SECONDS, algorithm: "HS256" });

    res.cookie(OAUTH_STATE_COOKIE, state.n, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "lax",
      path: "/api/v1/auth/google",
      maxAge: STATE_TTL_SECONDS * 1000,
    });

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state: signedState,
      prompt: "select_account",
    });

    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  } catch (error) {
    next(error);
  }
};

const redirectWithError = (res: Response, fallback: string, error: string): void => {
  res.redirect(`${fallback}${fallback.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);
};

/**
 * GET /auth/google/callback?code=&state=
 *
 * Exchanges the authorization code, resolves/creates the local user, issues the
 * platform session, and redirects the browser back to the frontend with a
 * one-time handoff code (redeemed automatically by the SPA's api layer).
 */
export const googleOAuthCallback = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const fallback = frontendUrl() || "https://riwaq-academy.org";
    const { code, state, error } = req.query;

    if (error) {
      redirectWithError(res, fallback, "google_denied");
      return;
    }

    let stateData: OAuthState;
    try {
      if (typeof state !== "string" || !state) throw new Error("missing state");
      stateData = jwt.verify(state, env.JWT_SECRET, { algorithms: ["HS256"] }) as OAuthState;
    } catch {
      redirectWithError(res, fallback, "invalid_google_state");
      return;
    }

    // The state must be bound to the browser that started the flow.
    const stateCookie = req.cookies?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/api/v1/auth/google" });
    if (
      !stateData.n ||
      typeof stateCookie !== "string" ||
      stateCookie.length !== stateData.n.length ||
      !crypto.timingSafeEqual(Buffer.from(stateCookie), Buffer.from(stateData.n))
    ) {
      redirectWithError(res, fallback, "invalid_google_state");
      return;
    }

    const redirectTo = sanitizeRedirectTo(stateData.r, fallback);

    if (typeof code !== "string" || !code) {
      redirectWithError(res, redirectTo, "google_auth_failed");
      return;
    }

    try {
      const redirectUri = getGoogleRedirectUri(req);
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !redirectUri) {
        redirectWithError(res, redirectTo, "google_not_configured");
        return;
      }

      const oauthClient = new OAuth2Client({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        redirectUri,
      });

      const { tokens } = await oauthClient.getToken(code);
      if (!tokens.id_token) {
        redirectWithError(res, redirectTo, "google_auth_failed");
        return;
      }

      const ticket = await oauthClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email || !payload.email_verified || !payload.sub) {
        redirectWithError(res, redirectTo, "google_verification_failed");
        return;
      }

      const result = await resolveGoogleUser(
        {
          email: payload.email.toLowerCase().trim(),
          givenName: payload.given_name,
          familyName: payload.family_name,
          googleId: payload.sub,
          picture: payload.picture,
        },
        req,
        { tenantSubdomain: stateData.t, subdomain: stateData.s, academyName: stateData.a },
      );

      if (!result.ok) {
        if (!("needsAcademy" in result)) {
          redirectWithError(res, redirectTo, result.error);
          return;
        }
        redirectWithError(res, redirectTo, "needs_academy");
        return;
      }

      const { user } = result;

      // Super admin sessions must always pass password + the email login code; OAuth would
      // silently bypass the platform's second factor.
      if (user.role === "SUPER_ADMIN") {
        audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role }, {
          reason: "super_admin_oauth_blocked",
        });
        redirectWithError(res, redirectTo, "super_admin_password_required");
        return;
      }

      const { accessToken, refreshToken } = await createSession(user);
      clearAdminAuthCookie(res);
      setAuthCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);

      audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        method: "google_oauth",
      });

      const effectiveSubdomain = user.tenant?.subdomain || stateData.t;

      const handoffCode = createHandoffCode(
        accessToken,
        refreshToken,
        user.role,
        user.firstName,
        effectiveSubdomain,
      );

      // Determine target host and protocol based on sanitized redirectTo (where user came from)
      let proto = env.NODE_ENV === "production" ? "https:" : "http:";
      let rootDomain = getPlatformRootDomain();
      let portSuffix = "";

      try {
        if (redirectTo) {
          const u = new URL(redirectTo);
          if (u.protocol === "https:" || u.protocol === "http:") {
            proto = u.protocol;
          }
          if (u.port && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) {
            portSuffix = `:${u.port}`;
          }
          rootDomain = getPlatformRootDomain(u.hostname);
        }
      } catch {}

      const isLocal = rootDomain === "localhost" || rootDomain === "127.0.0.1";

      // Teachers land directly on their academy's dashboard without any intermediate login page hop
      if ((user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") && effectiveSubdomain) {
        const host = isLocal ? `${effectiveSubdomain}.${rootDomain}${portSuffix}` : `${effectiveSubdomain}.${rootDomain}`;
        const target = `${proto}//${host}/dashboard?handoffCode=${handoffCode}`;
        res.redirect(target);
        return;
      }

      // Students land directly on their academy's home page without any intermediate login page hop
      if (user.role === "STUDENT" && effectiveSubdomain) {
        const host = isLocal ? `${effectiveSubdomain}.${rootDomain}${portSuffix}` : `${effectiveSubdomain}.${rootDomain}`;
        const target = `${proto}//${host}/?handoffCode=${handoffCode}`;
        res.redirect(target);
        return;
      }

      res.redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}handoffCode=${handoffCode}`);
    } catch {
      redirectWithError(res, redirectTo, "google_auth_failed");
    }
  } catch {
    redirectWithError(res, frontendUrl() || "https://riwaq-academy.org", "google_auth_failed");
  }
};