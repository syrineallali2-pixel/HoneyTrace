import pg from "pg";

import { config } from "./config.js";

const { Client, Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  application_name: "honeytrace-backend",
});

pool.on("error", (error) => {
  console.error("Unexpected idle PostgreSQL client error:", error.message);
});

export function createMigrationClient() {
  return new Client({
    connectionString: config.migrationDatabaseUrl,
    connectionTimeoutMillis: 10_000,
    application_name: "honeytrace-migrations",
  });
}
