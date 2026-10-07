// This module must be imported before any application modules in tests so that
// environment variables are configured before the Express app or Prisma are loaded.
// Always use a SEPARATE test database to avoid wiping development data.
// TEST_DATABASE_URL allows CI/containers to point tests at an ephemeral DB;
// DATABASE_URL is deliberately NOT honoured so a developer's shell config can
// never redirect the destructive test reset at the development database.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/riwaq_test?schema=public";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-do-not-use-in-production";
process.env.ADMIN_SECURITY_PIN = process.env.ADMIN_SECURITY_PIN || "123456";
process.env.NODE_ENV = "test";

export {};
