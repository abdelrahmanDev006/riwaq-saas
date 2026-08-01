import { PrismaClient } from "@prisma/client";

/**
 * PrismaClient singleton for the Riwaq monorepo.
 *
 * In a Node.js process, modules are cached after the first import, so
 * `new PrismaClient()` would normally run only once. However, during
 * development hot-reload (tsx watch, Next.js HMR, etc.) the module can be
 * re-evaluated and create many client instances, quickly exhausting the
 * database connection pool.
 *
 * We store the client on `globalThis` in non-production environments so that
 * reloads reuse the same instance. In production we rely on module caching.
 */
const prismaClientSingleton = () => {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// Graceful shutdown: disconnect from the database when the process exits.
// This prevents open connections from lingering during test/dev restarts.
const shutdown = async (signal: string) => {
  // eslint-disable-next-line no-console
  console.log(`[prisma] Received ${signal}, disconnecting...`);
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

export default prisma;

// Re-export all Prisma types/enums so consumers can still import them from
// the shared package (e.g. `import { UserRole, Prisma } from "@riwaq/database"`).
export * from "@prisma/client";
