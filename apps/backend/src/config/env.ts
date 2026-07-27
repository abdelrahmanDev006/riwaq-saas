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

export const env = {
  PORT: process.env.PORT || 4000,
  JWT_SECRET: getRequiredEnv("JWT_SECRET", "dev_only_change_this_secret"),
  NODE_ENV: nodeEnv,
  CORS_ORIGIN: getCorsOrigin(),
  ROOT_DOMAIN: process.env.ROOT_DOMAIN?.trim().toLowerCase(),
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN,
};
