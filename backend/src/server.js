import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { attachRealtime } from "./realtime/index.js";
import {
  connectToDatabase,
  disconnectFromDatabase,
  getDatabaseStatus,
} from "./config/database.js";

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[server] SpaceCraft API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`[server] Health check: http://localhost:${env.port}/api/health`);
  if (env.serveFrontend) {
    console.log(`[server] Serving built frontend from ${env.frontendDistDir}`);
  }
});

const io = attachRealtime(server);

connectToDatabase(env.mongodbUri)
  .then(() => {
    console.log("[database] MongoDB connected");
  })
  .catch((error) => {
    console.warn(`[database] MongoDB unavailable (${getDatabaseStatus()}): ${error.message}`);
    console.warn(
      "[database] API is running in degraded mode. Start MongoDB and restart the server to connect.",
    );
  });

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`[server] ${signal} received. Shutting down...`);

  const forceExit = setTimeout(() => {
    console.error("[server] Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
  forceExit.unref();

  io.close(async (error) => {
    if (error && error.code !== "ERR_SERVER_NOT_RUNNING") {
      console.error(`[server] Error while closing the HTTP server: ${error.message}`);
    }
    try {
      await disconnectFromDatabase();
    } catch (disconnectError) {
      console.error(`[database] Error while disconnecting: ${disconnectError.message}`);
    }

    clearTimeout(forceExit);
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("[process] Unhandled rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("[process] Uncaught exception:", error);
  shutdown("uncaughtException");
});
