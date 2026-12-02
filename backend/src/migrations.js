import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { createMigrationClient } from "./database.js";

const migrationsDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url)
);
const migrationLockId = "4928017716301";

export async function runMigrations() {
  const client = createMigrationClient();
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(migrationsDirectory))
      .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
      .sort();

    if (files.length === 0) {
      throw new Error("No database migration files were found.");
    }

    for (const file of files) {
      const sql = await readFile(new URL(`../migrations/${file}`, import.meta.url), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");

      await client.query("BEGIN");
      try {
        await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [
          migrationLockId,
        ]);

        const applied = await client.query(
          "SELECT checksum FROM schema_migrations WHERE version = $1",
          [file]
        );

        if (applied.rowCount > 0) {
          if (applied.rows[0].checksum !== checksum) {
            throw new Error(
              `Applied migration ${file} has changed; create a new migration instead.`
            );
          }

          await client.query("COMMIT");
          continue;
        }

        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)",
          [file, checksum]
        );
        await client.query("COMMIT");
        console.log(`Applied database migration ${file}.`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}
