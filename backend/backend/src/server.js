import { createApp } from "./app.js";
import { closePool, validateDatabaseConnection } from "./config/database.js";
import { getConfig } from "./config/env.js";
import { startBackgroundJobs, stopBackgroundJobs } from "./jobs/reservationCleanupJob.js";
import { logger } from "./utils/logger.js";

let serverInstance = null;
let shuttingDown = false;

export async function startServer() {
  const config = getConfig();
  const dbInfo = await validateDatabaseConnection();
  logger.info("PostgreSQL connection validated", {
    database: dbInfo.database_name,
    environment: config.nodeEnv,
  });

  const app = createApp();

  serverInstance = await new Promise((resolve, reject) => {
    const srv = app.listen(config.port, () => {
      logger.info(`Server listening on port ${config.port}`, {
        url: config.appUrl,
        corsOrigins: config.cors.origins,
      });
      resolve(srv);
    });
    srv.on("error", reject);
  });

  startBackgroundJobs();
  return serverInstance;
}

export async function shutdownServer(signal = "SIGTERM") {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("Graceful shutdown initiated", { signal });

  stopBackgroundJobs();

  if (serverInstance) {
    await new Promise((resolve) => {
      serverInstance.close(() => resolve());
    });
    serverInstance = null;
  }

  await closePool();
  logger.info("Server and database pool closed cleanly");
}

export function registerProcessHandlers() {
  process.on("SIGINT", () => {
    shutdownServer("SIGINT")
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });

  process.on("SIGTERM", () => {
    shutdownServer("SIGTERM")
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });

  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled Promise Rejection", {
      message: reason instanceof Error ? reason.message : String(reason),
    });
  });

  process.on("uncaughtException", (err) => {
    logger.error("Uncaught Exception", { message: err.message, stack: err.stack });
    shutdownServer("uncaughtException").finally(() => process.exit(1));
  });
}
