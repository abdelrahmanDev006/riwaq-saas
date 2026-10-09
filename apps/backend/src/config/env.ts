import dotenv from "dotenv";
import path from "path";
import fs from "fs";

const rootEnvPath = path.resolve(process.cwd(), "../../.env");
const localEnvPath = path.resolve(process.cwd(), ".env");
const envFile = fs.existsSync(rootEnvPath) ? rootEnvPath : localEnvPath;
dotenv.config({ path: envFile });

const nodeEnv = process.env.NODE_ENV || "development";

// Fallbacks for developer conveniences (hardcoded JWT_SECRET, MinIO defaults,
// etc.) must NEVER be reachable outside an explicitly declared development or
// test environment. A production box with NODE_ENV unset previously fell
// through to this branch, which would have exposed the well-known development
// secret — so an explicit NODE_ENV=development/test is now required.
const isExplicitDevOrTest = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";

const getRequiredEnv = (name: string, developmentFallback?: string): string => {
  const value = process.env[name];
  if (value) return value;
  if (isExplicitDevOrTest && developmentFallback) return developmentFallback;
  throw new Error(`Missing required environment variable: ${name}`);
};

const getCorsOrigin = () => {
  const configured = process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean);
  if (configured?.length) return configured;
  if (process.env.ROOT_DOMAIN) return [];
  // Fail closed: an unset NODE_ENV must not silently allow every origin.
  if (!isExplicitDevOrTest) throw new Error("Missing required environment variable: CORS_ORIGIN");
  return true;
};

const getCookieDomain = (): string | undefined => {
  // Host-only cookies are the secure default: the API host receives them from
  // every tenant subdomain, and each tenant subdomain stays isolated from the
  // rest. Only set this explicitly if you deliberately need cookies shared
  // across multiple hosts (e.g. legacy setups) — not recommended.
  if (process.env.COOKIE_DOMAIN?.trim()) {
    return process.env.COOKIE_DOMAIN.trim();
  }
  return undefined;
};

const parseBooleanEnv = (value: string | undefined): boolean => value?.toLowerCase() === "true";

const cookieSecure = parseBooleanEnv(process.env.COOKIE_SECURE);
const cookieSameSite = ((): "strict" | "lax" | "none" | undefined => {
  const value = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();
  if (value === "strict" || value === "lax" || value === "none") return value;
  return "lax";
})();

const allowSuperAdminBootstrap = parseBooleanEnv(process.env.ALLOW_SUPER_ADMIN_BOOTSTRAP);

// Prisma reads DATABASE_URL from process.env, but fail fast here so the
// server never starts without a configured database connection.
getRequiredEnv("DATABASE_URL");

// Security guards are keyed off *explicit* dev/test, not the NODE_ENV default,
// so a production box with NODE_ENV unset fails closed instead of silently
// running with insecure development settings.
if (!isExplicitDevOrTest && !cookieSecure) {
  throw new Error("COOKIE_SECURE must be true outside an explicit development/test environment");
}
if (cookieSameSite === "none" && !cookieSecure) {
  throw new Error("COOKIE_SAME_SITE=none requires COOKIE_SECURE=true");
}
// ALLOW_SUPER_ADMIN_BOOTSTRAP is permitted temporarily in production to allow initial deploy.sh bootstrap

if (process.env.SSR_PROXY_SECRET && (Buffer.byteLength(process.env.SSR_PROXY_SECRET) < 32 || process.env.SSR_PROXY_SECRET === process.env.JWT_SECRET)) {
  throw new Error("SSR_PROXY_SECRET must be a dedicated secret of at least 32 bytes");
}

const jwtSecret = getRequiredEnv("JWT_SECRET", "dev_only_change_this_secret");
if (!isExplicitDevOrTest && jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters outside an explicit development/test environment");
}

// Multi-instance deployments need a shared rate-limit store. Fail closed
// outside dev/test unless the operator explicitly accepts the per-process
// in-memory fallback for a documented single-instance deployment.
if (!isExplicitDevOrTest && !process.env.REDIS_URL && process.env.ALLOW_MEMORY_RATE_LIMIT !== "true") {
  throw new Error(
    "REDIS_URL is required outside development/test. Set ALLOW_MEMORY_RATE_LIMIT=true only for a single-instance deployment."
  );
}

const parseIntEnv = (value: string | undefined, fallback: number): number => {
  const parsed = value ? parseInt(value, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};



export const env = {
  PORT: process.env.PORT || 4000,
  JWT_SECRET: jwtSecret,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  REFRESH_TOKEN_COOKIE_MAX_AGE_MS: parseIntEnv(process.env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS, 7 * 24 * 60 * 60 * 1000),
  NODE_ENV: nodeEnv,
  IS_EXPLICIT_DEV_OR_TEST: isExplicitDevOrTest,
  CORS_ORIGIN: getCorsOrigin(),
  ROOT_DOMAIN: process.env.ROOT_DOMAIN?.trim().toLowerCase(),
  COOKIE_DOMAIN: getCookieDomain(),
  COOKIE_SECURE: parseBooleanEnv(process.env.COOKIE_SECURE),
  COOKIE_SAME_SITE: cookieSameSite,
  AWS_REGION: getRequiredEnv("AWS_REGION", "us-east-1"),
  AWS_ACCESS_KEY_ID: getRequiredEnv("AWS_ACCESS_KEY_ID", "minioadmin"),
  AWS_SECRET_ACCESS_KEY: getRequiredEnv("AWS_SECRET_ACCESS_KEY", "minioadmin"),
  AWS_ENDPOINT: getRequiredEnv("AWS_ENDPOINT", "http://localhost:9000"),
  AWS_S3_BUCKET: getRequiredEnv("AWS_S3_BUCKET", "riwaq-storage-bucket"),
  AWS_FORCE_PATH_STYLE: process.env.AWS_FORCE_PATH_STYLE !== undefined
    ? parseBooleanEnv(process.env.AWS_FORCE_PATH_STYLE)
    : true,
  // External video URLs are intentionally supported when this flag is true.
  // The server never fetches the URL; it is only stored and returned to clients.
  // Enabling this means tenants may reference arbitrary third-party URLs, which
  // can have privacy/tracking implications for students.
  ALLOW_EXTERNAL_VIDEO_URLS: process.env.ALLOW_EXTERNAL_VIDEO_URLS
    ? parseBooleanEnv(process.env.ALLOW_EXTERNAL_VIDEO_URLS)
    : false,
  ALLOW_SUPER_ADMIN_BOOTSTRAP: allowSuperAdminBootstrap,
  // When true, SUPER_ADMIN logins require a 6-digit code sent to the account email.
  REQUIRE_2FA_FOR_SUPER_ADMIN: parseBooleanEnv(process.env.REQUIRE_2FA_FOR_SUPER_ADMIN),
  // Security PIN for Super Admin login (optional fallback if not set in DB; empty if unset)
  ADMIN_SECURITY_PIN: process.env.ADMIN_SECURITY_PIN || "",
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase(),
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD,
  SUPER_ADMIN_FIRST_NAME: process.env.SUPER_ADMIN_FIRST_NAME || "Platform",
  SUPER_ADMIN_LAST_NAME: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
  // The exact Google-side callback URL. In production this MUST point at the
  // API's root domain (e.g. https://riwaq-academy.org/api/v1/auth/google/callback) so
  // that tenant subdomains never need per-origin Google configuration.
  GOOGLE_REDIRECT_URI:
    process.env.GOOGLE_REDIRECT_URI ||
    (process.env.ROOT_DOMAIN
      ? `https://api.${process.env.ROOT_DOMAIN}/api/v1/auth/google/callback`
      : nodeEnv === "production"
      ? "https://api.riwaq-academy.org/api/v1/auth/google/callback"
      : "http://localhost:4000/api/v1/auth/google/callback"),
  // Public frontend origin used to build tenant redirect URLs after Google OAuth.
  FRONTEND_URL:
    process.env.FRONTEND_URL ||
    (process.env.ROOT_DOMAIN
      ? `https://${process.env.ROOT_DOMAIN}`
      : nodeEnv === "production"
      ? "https://riwaq-academy.org"
      : "http://localhost:3000"),
  // Email verification (OTP) is opt-in via REQUIRE_EMAIL_VERIFICATION=true
  REQUIRE_EMAIL_VERIFICATION: parseBooleanEnv(process.env.REQUIRE_EMAIL_VERIFICATION),
  // Paymob Payment Gateway Configuration
  PAYMOB_API_KEY: process.env.PAYMOB_API_KEY || "",
  PAYMOB_SECRET_KEY: process.env.PAYMOB_SECRET_KEY || "",
  PAYMOB_PUBLIC_KEY: process.env.PAYMOB_PUBLIC_KEY || "",
  PAYMOB_CARD_INTEGRATION_ID: process.env.PAYMOB_CARD_INTEGRATION_ID || "",
  PAYMOB_WALLET_INTEGRATION_ID: process.env.PAYMOB_WALLET_INTEGRATION_ID || "",
  PAYMOB_HMAC_SECRET: process.env.PAYMOB_HMAC_SECRET || "",
};
