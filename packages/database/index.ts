import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, PrismaClient } from "@prisma/client";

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
/**
 * Augment the DATABASE_URL with explicit pool sizing.
 *
 * Prisma's default pool (`num_cpus * 2 + 1`) is far too small for thousands of
 * concurrent students: every request already spends 2 of those connections on
 * middleware lookups (tenant + user). We pin a larger pool and a bounded
 * pool timeout so requests fail fast with a clear error instead of sitting in
 * the queue indefinitely. Override via PRISMA_CONNECTION_LIMIT if needed.
 */
const buildPooledDatabaseUrl = (url: string | undefined): string | undefined => {
  if (!url) return url;
  const connectionLimit = process.env.PRISMA_CONNECTION_LIMIT || "20";
  const params: string[] = [];
  if (!url.includes("connection_limit=")) params.push(`connection_limit=${connectionLimit}`);
  if (!url.includes("pool_timeout=")) params.push("pool_timeout=10");
  if (params.length === 0) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}${params.join("&")}`;
};

const prismaClientSingleton = () => {
  return new PrismaClient({
    datasources: {
      db: { url: buildPooledDatabaseUrl(process.env.DATABASE_URL) },
    },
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

const rootPrisma = globalForPrisma.prisma ?? prismaClientSingleton();
const tenantReaders = new AsyncLocalStorage<{ tenantId: string; client: Prisma.TransactionClient }>();

export const isTenantReaderActive = (): boolean => tenantReaders.getStore() !== undefined;

export async function withTenantReader<T>(tenantId: string, read: () => Promise<T>): Promise<T> {
  if (!tenantId.trim()) throw new Error("Missing database tenant scope");
  const active = tenantReaders.getStore();
  if (active) {
    if (active.tenantId !== tenantId) throw new Error("Cannot change an active database tenant scope");
    return read();
  }
  return rootPrisma.$transaction(async (client) => {
    await client.$executeRaw`SET TRANSACTION READ ONLY`;
    await client.$executeRaw`SET LOCAL ROLE riwaq_tenant_reader`;
    await client.$queryRaw`SELECT set_config('riwaq.tenant_id', ${tenantId}, true)`;
    return tenantReaders.run({ tenantId, client }, read);
  }, { maxWait: 3000, timeout: 10000 });
}

export const prisma = new Proxy(rootPrisma, {
  get(target, property) {
    const client = tenantReaders.getStore()?.client ?? target;
    if (client !== target && !(property in client)) {
      throw new Error("Database operation is unavailable in a tenant read scope");
    }
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = rootPrisma;
}

// Lifecycle note: this package intentionally registers NO process signal
// handlers. The application owns graceful shutdown (see apps/backend app.ts)
// so an immediate process.exit here can never race an in-flight drain.

export default prisma;

// Re-export all Prisma types/enums so consumers can still import them from
// the shared package (e.g. `import { UserRole, Prisma } from "@riwaq/database"`).
export * from "@prisma/client";
