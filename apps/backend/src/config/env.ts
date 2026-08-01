import dotenv from "dotenv";
dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";

const getRequiredEnv = (name: string, developmentFallback?: string): string => {
  const value = process.env[name];
  if (value) return value;
  if (nodeEnv !== "production" && developmentFallback) return developmentFallback;
  throw new Error(`Missing required environment variable: ${name}`);
};

const getCorsOrigin = () => {
  const configured = process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean);
  if (configured?.length) return configured;
  if (process.env.ROOT_DOMAIN) return [];
  if (nodeEnv === "production") throw new Error("Missing required environment variable: CORS_ORIGIN");
  return true;
};

const getCookieDomain = (): string | undefined => {
  if (process.env.COOKIE_DOMAIN?.trim()) {
    return process.env.COOKIE_DOMAIN.trim();
  }
  const rootDomain = process.env.ROOT_DOMAIN?.trim().toLowerCase();
  if (rootDomain && rootDomain !== "localhost") {
    return rootDomain.startsWith(".") ? rootDomain : `.${rootDomain}`;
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

if (nodeEnv === "production" && !cookieSecure) {
  throw new Error("COOKIE_SECURE must be true in production");
}
if (cookieSameSite === "none" && !cookieSecure) {
  throw new Error("COOKIE_SAME_SITE=none requires COOKIE_SECURE=true");
}
if (nodeEnv === "production" && allowSuperAdminBootstrap) {
  throw new Error("ALLOW_SUPER_ADMIN_BOOTSTRAP must be false in production");
}

const parseIntEnv = (value: string | undefined, fallback: number): number => {
  const parsed = value ? parseInt(value, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const getCookieSameSite = (): "strict" | "lax" | "none" | undefined => {
  const value = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();
  if (value === "strict" || value === "lax" || value === "none") return value;
  return "lax";
};

export const env = {
  PORT: process.env.PORT || 4000,
  JWT_SECRET: getRequiredEnv("JWT_SECRET", "dev_only_change_this_secret"),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  REFRESH_TOKEN_COOKIE_MAX_AGE_MS: parseIntEnv(process.env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS, 7 * 24 * 60 * 60 * 1000),
  NODE_ENV: nodeEnv,
  CORS_ORIGIN: getCorsOrigin(),
  ROOT_DOMAIN: process.env.ROOT_DOMAIN?.trim().toLowerCase(),
  COOKIE_DOMAIN: getCookieDomain(),
  COOKIE_SECURE: parseBooleanEnv(process.env.COOKIE_SECURE),
  COOKIE_SAME_SITE: getCookieSameSite(),
  AWS_REGION: getRequiredEnv("AWS_REGION", "us-east-1"),
  AWS_ACCESS_KEY_ID: getRequiredEnv("AWS_ACCESS_KEY_ID", "minioadmin"),
  AWS_SECRET_ACCESS_KEY: getRequiredEnv("AWS_SECRET_ACCESS_KEY", "minioadmin"),
  AWS_ENDPOINT: getRequiredEnv("AWS_ENDPOINT", "http://localhost:9000"),
  AWS_S3_BUCKET: getRequiredEnv("AWS_S3_BUCKET", "riwaq-storage-bucket"),
  AWS_FORCE_PATH_STYLE: parseBooleanEnv(process.env.AWS_FORCE_PATH_STYLE) || true,
  // External video URLs are intentionally supported when this flag is true.
  // The server never fetches the URL; it is only stored and returned to clients.
  // Enabling this means tenants may reference arbitrary third-party URLs, which
  // can have privacy/tracking implications for students.
  ALLOW_EXTERNAL_VIDEO_URLS: process.env.ALLOW_EXTERNAL_VIDEO_URLS
    ? parseBooleanEnv(process.env.ALLOW_EXTERNAL_VIDEO_URLS)
    : true,
  ALLOW_SUPER_ADMIN_BOOTSTRAP: allowSuperAdminBootstrap,
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase(),
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD,
  SUPER_ADMIN_FIRST_NAME: process.env.SUPER_ADMIN_FIRST_NAME || "Platform",
  SUPER_ADMIN_LAST_NAME: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
};
