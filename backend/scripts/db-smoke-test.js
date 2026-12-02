import { randomBytes } from "node:crypto";

import { pool } from "../src/database.js";

const testChainId = "9223372036854775806";
const contractAddress = `0x${randomBytes(20).toString("hex")}`;
const walletAddress = `0x${randomBytes(20).toString("hex")}`;
const roleHash = `0x${randomBytes(32).toString("hex")}`;
const transactionHash = `0x${randomBytes(32).toString("hex")}`;
const timestamp = Math.floor(Date.now() / 1000).toString();
const notes = "transactional database smoke test";
const client = await pool.connect();

try {
  await client.query("BEGIN");

  await client.query(
    `INSERT INTO stakeholders (
       chain_id, contract_address, wallet_address, role_hash, role_name,
       is_active, granted_by, last_updated_block, last_updated_log_index
     ) VALUES ($1, $2, $3, $4, 'BEEKEEPER_ROLE', true, $5, 1, 0)`,
    [
      testChainId,
      contractAddress,
      walletAddress,
      roleHash,
      `0x${randomBytes(20).toString("hex")}`,
    ]
  );

  await client.query(
    `INSERT INTO honey_batches (
       chain_id, contract_address, batch_id, beekeeper_address, honey_type,
       hive_id, harvest_date, quantity_grams, origin_region, current_status,
       sync_block_number
     ) VALUES ($1, $2, 1, $3, 'Smoke test', 'TEST-HIVE', $4, 250, 'Test region', 0, 1)`,
    [testChainId, contractAddress, walletAddress, timestamp]
  );

  await client.query(
    `INSERT INTO traceability_events (
       chain_id, contract_address, batch_id, stage, actor_address,
       event_timestamp, location, notes, block_number, transaction_hash,
       log_index
     ) VALUES ($1, $2, 1, 0, $3, $4, 'Test region', $5, 1, $6, 0)`,
    [
      testChainId,
      contractAddress,
      walletAddress,
      timestamp,
      notes,
      transactionHash,
    ]
  );

  const readResult = await client.query(
    `SELECT stakeholders.role_name, honey_batches.honey_type,
            traceability_events.notes
     FROM stakeholders
     JOIN honey_batches USING (chain_id, contract_address)
     JOIN traceability_events USING (chain_id, contract_address, batch_id)
     WHERE stakeholders.chain_id = $1
       AND stakeholders.contract_address = $2
       AND honey_batches.batch_id = 1
       AND traceability_events.transaction_hash = $3`,
    [testChainId, contractAddress, transactionHash]
  );

  if (
    readResult.rowCount !== 1 ||
    readResult.rows[0].role_name !== "BEEKEEPER_ROLE" ||
    readResult.rows[0].honey_type !== "Smoke test" ||
    readResult.rows[0].notes !== notes
  ) {
    throw new Error("PostgreSQL insert/read verification returned unexpected data.");
  }

  await client.query("ROLLBACK");
  const rollbackResult = await pool.query(
    `SELECT count(*)::int AS row_count
     FROM honey_batches
     WHERE chain_id = $1 AND contract_address = $2`,
    [testChainId, contractAddress]
  );
  if (rollbackResult.rows[0].row_count !== 0) {
    throw new Error("Smoke-test rows remained after rollback.");
  }

  console.log(
    "PostgreSQL connection, stakeholder/batch/event inserts, joined read, and rollback passed."
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => undefined);
  console.error(
    "PostgreSQL smoke test failed:",
    error instanceof Error ? error.message : "Unknown database error."
  );
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
