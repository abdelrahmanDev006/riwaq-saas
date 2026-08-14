// This module must be imported before any application modules in tests so that
// environment variables are configured before the Express app or Prisma are loaded.
// Always use a SEPARATE test database to avoid wiping development data.
process.env.DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5432/riwaq_test?schema=public";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-do-not-use-in-production";
process.env.NODE_ENV = "test";

export {};
