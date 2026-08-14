import cron from "node-cron";
import { prisma } from "@riwaq/database";
import { logger } from "./utils/logger";
import { processEmailQueue } from "./utils/email";

export const initCronJobs = () => {
  // Run every hour to check for expired trials
  cron.schedule("0 * * * *", async () => {
    logger.info("Running Trial Expiration Job...");
    try {
      const result = await prisma.tenantSubscription.updateMany({
        where: {
          status: "TRIAL",
          trialEndsAt: {
            lt: new Date(),
          },
        },
        data: {
          status: "EXPIRED",
        },
      });

      if (result.count > 0) {
        logger.info(`Expired ${result.count} trial subscriptions.`);
      }
    } catch (error) {
      logger.error("Error running trial expiration job:", { error: error instanceof Error ? error.message : String(error) });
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

  logger.info("Cron jobs initialized.");
};
