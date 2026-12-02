import { runMigrations } from "../src/migrations.js";

try {
  await runMigrations();
  console.log("Database migrations are up to date.");
} catch (error) {
  console.error(
    "Database migration failed:",
    error instanceof Error ? error.message : "Unknown migration error."
  );
  process.exitCode = 1;
}
