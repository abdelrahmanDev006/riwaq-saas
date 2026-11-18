import Redis from "ioredis";
import { logger } from "../utils/logger";

/**
 * Shared Redis client singleton.
 *
 * Centralises Redis connections so rate-limiting, handoff, cron leader
 * election, and health checks all share a single client instead of each
 * module creating its own.
 *
 * When REDIS_URL is not set the export is `null` and every consumer
 * must handle the absent-Redis case gracefully (fall back to in-memory).
 */

let client: Redis | null = null;
let connectionFailed = false;

export const getRedisClient = (): Redis | null => {
  if (client) return client;
  if (connectionFailed) return null;

  const url = process.env.REDIS_URL;
  if (!url) return null;

  try {
    client = new Redis(url, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 5) {
          connectionFailed = true;
          logger.error("Redis connection failed permanently after 5 retries.");
          return null; // stop retrying
        }
        return Math.min(times * 200, 3000);
      },
      lazyConnect: true,
      enableReadyCheck: true,
    });

    client.on("error", (err) => {
      logger.error("Redis client error", { error: err.message });
    });

    client.on("connect", () => {
      connectionFailed = false;
      logger.info("Redis client connected.");
    });

    return client;
  } catch {
    connectionFailed = true;
    return null;
  }
};

/**
 * Ping Redis to verify connectivity. Returns true if the server responds
 * with PONG within a reasonable timeout, false otherwise.
 */
export const pingRedis = async (): Promise<boolean> => {
  const redis = getRedisClient();
  if (!redis) return false;
  try {
    const result = await Promise.race([
      redis.ping(),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error("timeout")), 2000)),
    ]);
    return result === "PONG";
  } catch {
    return false;
  }
};

/**
 * Gracefully close the Redis connection. Called during server shutdown.
 */
export const disconnectRedis = async (): Promise<void> => {
  if (client) {
    try {
      await client.quit();
    } catch {
      // Ignore — we're shutting down anyway.
    }
    client = null;
  }
};
