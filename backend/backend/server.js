import { registerProcessHandlers, startServer } from "./src/server.js";
import { logger } from "./src/utils/logger.js";

registerProcessHandlers();

startServer().catch((err) => {
  logger.error("Failed to start backend server", { message: err.message });
  console.error(err.message);
  process.exit(1);
});
