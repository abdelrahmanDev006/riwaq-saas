import cron from "node-cron";
import { prisma } from "@riwaq/database";
import { logger } from "./utils/logger";
import { processEmailQueue } from "./utils/email";

export const initCronJobs = () => {
  // Run every hour to check for expired subscriptions (respecting 3-day grace period)
  cron.schedule("0 * * * *", async () => {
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
  });

  // Run every minute to flush queued emails (durable queue with retry/backoff)
  cron.schedule("* * * * *", async () => {
    try {
      const processed = await processEmailQueue();
      if (processed > 0) {
        logger.info(`Email queue: processed ${processed} jobs.`);
      }
    } catch (error) {
      logger.error("Error processing email queue:", { error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Run daily at 03:30 AM to prune old completed/failed email jobs (30-day retention)
  cron.schedule("30 3 * * *", async () => {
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
  });

  logger.info("Cron jobs initialized.");
};
