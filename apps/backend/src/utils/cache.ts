/**
 * Minimal in-memory TTL cache for hot middleware lookups (tenant + user).
 *
 * These rows change rarely (status flips, suspensions), so a short TTL is a
 * safe trade: it removes ~2 DB queries from EVERY API request — the single
 * biggest fixed tax on the connection pool under heavy student load.
 *
 * Disabled entirely in test mode so seeded data changes are always observed.
 * Kept deliberately simple: bounded size with lazy eviction, no Redis — a
 * per-process cache is correct here because tenant/user rows are the same on
 * every instance.
 */
type CacheEntry = {
  value: unknown;
  expiresAt: number;
};

const isTest = () => process.env.NODE_ENV === "test";

const memory = new Map<string, CacheEntry>();
const MAX_ENTRIES = 10_000;
const DEFAULT_TTL_MS = 60_000;

export const cacheGet = <T>(key: string): T | undefined => {
  if (isTest()) return undefined;
  const entry = memory.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    memory.delete(key);
    return undefined;
  }
  return entry.value as T;
};

export const cacheSet = (key: string, value: unknown, ttlMs: number = DEFAULT_TTL_MS): void => {
  if (isTest()) return;
  if (memory.size >= MAX_ENTRIES) {
    // Lazy eviction: drop the oldest entry to keep the cache bounded.
    const oldestKey = memory.keys().next().value;
    if (oldestKey !== undefined) memory.delete(oldestKey);
  }
  memory.set(key, { value, expiresAt: Date.now() + ttlMs });
};

export const cacheDelete = (key: string): void => {
  memory.delete(key);
};

export const cacheClear = (): void => {
  memory.clear();
};
