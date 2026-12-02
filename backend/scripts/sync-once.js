import { config } from "../src/config.js";
import { pool } from "../src/database.js";
import { runMigrations } from "../src/migrations.js";
import { createSynchronizer } from "../src/synchronizer.js";

const synchronizer = createSynchronizer(pool);

try {
  await runMigrations();
  const result = await synchronizer.syncOnce();
  console.log("Blockchain synchronization completed:", JSON.stringify(result));
} catch (error) {
  console.error(
    "Blockchain synchronization failed:",
    error instanceof Error ? error.message : "Unknown synchronization error."
  );
  process.exitCode = 1;
} finally {
  await synchronizer.provider.destroy();
  await pool.end();
}
