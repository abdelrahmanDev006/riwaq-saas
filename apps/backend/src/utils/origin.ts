import { env } from "../config/env";

/**
 * True when the origin belongs to the platform itself: the configured CORS
 * allowlist, loopback addresses in explicit dev/test, or any subdomain of
 * ROOT_DOMAIN.
 */
export const isAllowedRootDomainOrigin = (origin: string): boolean => {
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== "http:" && protocol !== "https:") return false;

    const isLoopback =
      hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");
    if (isLoopback) {
      return env.IS_EXPLICIT_DEV_OR_TEST;
    }

    const rootDomain = env.ROOT_DOMAIN || "riwaq-academy.org";
    const cleanDomain = rootDomain.split(":")[0];
    return hostname === cleanDomain || hostname.endsWith(`.${cleanDomain}`);
  } catch {
    return false;
  }
};

/**
 * Origin allowlist shared by CORS and the CSRF middleware. A missing origin
 * (non-browser clients, curl, server-to-server) is not an allowlist decision —
 * callers decide how to treat it.
 */
export const isOriginAllowed = (origin: string | undefined): boolean => {
  if (!origin) return false;
  if (env.CORS_ORIGIN === true) return true;
  if (
    Array.isArray(env.CORS_ORIGIN) &&
    (env.CORS_ORIGIN.includes(origin) || isAllowedRootDomainOrigin(origin))
  ) {
    return true;
  }
  return false;
};
