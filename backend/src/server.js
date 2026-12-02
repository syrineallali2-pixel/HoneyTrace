import { createApp } from "./app.js";
import { config } from "./config.js";
import { pool } from "./database.js";
import { runMigrations } from "./migrations.js";
import { createSynchronizer } from "./synchronizer.js";

async function startServer() {
  await runMigrations();

  const synchronizer = createSynchronizer(pool);
  const app = createApp({ pool, synchronizer });
  const server = app.listen(config.port);

  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  console.log(`HoneyTrace API listening on port ${config.port}.`);

  const synchronize = () => {
    void synchronizer.syncOnce().catch((error) => {
      console.error("Blockchain synchronization failed:", error.message);
    });
  };
  synchronize();

  const syncTimer = setInterval(synchronize, config.syncIntervalMs);
  syncTimer.unref();

  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`Received ${signal}; closing HoneyTrace API.`);
    clearInterval(syncTimer);
    server.close(async () => {
      await synchronizer.provider.destroy();
      await pool.end();
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch(async (error) => {
  console.error(
    "HoneyTrace backend startup failed:",
    error instanceof Error ? error.message : "Unknown startup error."
  );
  await pool.end();
  process.exitCode = 1;
});
