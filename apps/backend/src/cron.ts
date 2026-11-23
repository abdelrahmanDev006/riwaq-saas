import cron from "node-cron";
import { scanStorageUsageBatch } from "./services/usage.service";
import { randomUUID } from "crypto";
import { prisma } from "@riwaq/database";
import { logger } from "./utils/logger";
import { processEmailQueue } from "./utils/email";
import { getRedisClient } from "./config/redis";

// All schedules are evaluated in a single explicit timezone so "3:30 AM"
// means the same thing on every host. Override with CRON_TIMEZONE.
const CRON_TIMEZONE = process.env.CRON_TIMEZONE || "Africa/Cairo";

// Unique per process so the advisory lock can tell instances apart.
const INSTANCE_ID = randomUUID();

/**
 * Run a cron job under a Redis advisory lock so multiple replicas never execute
 * the same job concurrently. When Redis is unavailable the job runs locally
 * (the application is single-instance without Redis by definition).
 */
const withCronLock = async (
  name: string,
  ttlSeconds: number,
  job: () => Promise<void>
): Promise<void> => {
  const redis = getRedisClient();

  if (!redis) {
    await job();
    return;
  }

  const lockKey = `cron:lock:${name}`;
  let acquired = false;

  try {
    const result = await redis.set(lockKey, INSTANCE_ID, "EX", ttlSeconds, "NX");
    acquired = result === "OK";
  } catch (error) {
    logger.warn(`[cron] Could not acquire lock for ${name}; running locally`, {
      error: error instanceof Error ? error.message : String(error),
    });
    await job();
    return;
  }

  if (!acquired) {
    logger.info(`[cron] ${name} is already running on another instance — skipping.`);
    return;
  }

  try {
    await job();
  } finally {
    try {
      // Release only our own lock (best-effort).
      const owner = await redis.get(lockKey);
      if (owner === INSTANCE_ID) {
        await redis.del(lockKey);
      }
    } catch {
      // Lock will expire on its own.
    }
  }
};

export const initCronJobs = () => {
  // Explicit opt-in prevents developer/test cron jobs from querying live provider storage.
  if (process.env.USAGE_INVENTORY_ENABLED === "true") {
    cron.schedule("*/15 * * * *", () => withCronLock("usage-inventory", 15 * 60, async () => {
      try { await scanStorageUsageBatch(); } catch { logger.error("USAGE_INVENTORY_JOB_FAILED"); }
    }), { timezone: CRON_TIMEZONE });
  }
  // Run every hour to check for expired subscriptions (respecting 3-day grace period)
  cron.schedule(
    "0 * * * *",
    () =>
      withCronLock("subscription-expiry", 50 * 60, async () => {
        logger.info("Running Subscription Expiration Job...");
        try {
          const graceCutoff = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

          const [expiredTrials, expiredActive] = await Promise.all([
            prisma.tenantSubscription.updateMany({
              where: {
                status: "TRIAL",
                trialEndsAt: {
                  lt: graceCutoff,
                },
              },
              data: {
                status: "EXPIRED",
              },
            }),
            prisma.tenantSubscription.updateMany({
              where: {
                status: "ACTIVE",
                currentPeriodEnd: {
                  lt: graceCutoff,
                },
              },
              data: {
                status: "EXPIRED",
              },
            }),
          ]);

          const totalExpired = expiredTrials.count + expiredActive.count;
          if (totalExpired > 0) {
            logger.info(`Expired ${totalExpired} subscriptions past grace period.`);
          }
        } catch (error) {
          logger.error("Error running subscription expiration job:", { error: error instanceof Error ? error.message : String(error) });
        }
      }),
    { timezone: CRON_TIMEZONE }
  );

  // Run every minute to flush queued emails (durable queue with retry/backoff)
  cron.schedule(
    "* * * * *",
    () =>
      withCronLock("email-queue", 55, async () => {
        try {
          const processed = await processEmailQueue();
          if (processed > 0) {
            logger.info(`Email queue: processed ${processed} jobs.`);
          }
        } catch (error) {
          logger.error("Error processing email queue:", { error: error instanceof Error ? error.message : String(error) });
        }
      }),
    { timezone: CRON_TIMEZONE }
  );

  // Run daily at 03:30 AM to prune old completed/failed email jobs (30-day retention)
  cron.schedule(
    "30 3 * * *",
    () =>
      withCronLock("email-prune", 23 * 60 * 60, async () => {
        try {
          const retentionCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
          const deleted = await prisma.emailJob.deleteMany({
            where: {
              status: { in: ["SENT", "FAILED"] },
              createdAt: { lt: retentionCutoff },
            },
          });
          if (deleted.count > 0) {
            logger.info(`Pruned ${deleted.count} old email jobs older than 30 days.`);
          }
        } catch (error) {
          logger.error("Error pruning old email jobs:", { error: error instanceof Error ? error.message : String(error) });
        }
      }),
    { timezone: CRON_TIMEZONE }
  );

  logger.info("Cron jobs initialized.", { timezone: CRON_TIMEZONE });
};
