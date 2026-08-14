import { startServer } from "./app";
import { captureException } from "./utils/sentry";

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  captureException(error, { fatal: "uncaughtException" });
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  captureException(reason, { fatal: "unhandledRejection" });
  process.exit(1);
});

startServer();
