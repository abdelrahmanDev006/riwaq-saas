import * as Sentry from "@sentry/node";
import { env } from "../config/env";

let initialized = false;

export const initSentry = (): void => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    return;
  }

  Sentry.init({
    dsn,
    environment: env.NODE_ENV,
    tracesSampleRate: env.NODE_ENV === "production" ? 0.1 : 1.0,
    profilesSampleRate: env.NODE_ENV === "production" ? 0.1 : 1.0,
  });
  initialized = true;
};

export const captureException = (error: unknown, context?: Record<string, unknown>): void => {
  if (!initialized) return;
  Sentry.captureException(error, { extra: context });
};

export { Sentry };