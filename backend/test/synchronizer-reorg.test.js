import assert from "node:assert/strict";
import test from "node:test";
import { Interface } from "ethers";

import { honeyTraceAbi } from "../src/chain/honeytrace-abi.js";

process.env.HONEYTRACE_ADDRESS =
  "0x5FbDB2315678afecb367f032d93F642f64180aa3";
process.env.DATABASE_URL = "postgres://test:test@localhost/test";
process.env.DATABASE_URL_UNPOOLED = "postgres://test:test@localhost/test";
process.env.EXPECTED_CHAIN_ID = "31337";
process.env.SYNC_START_BLOCK = "100";
process.env.SYNC_CONFIRMATIONS = "2";
process.env.SYNC_RANGE_SIZE = "2";

const { createSynchronizer } = await import("../src/synchronizer.js");

function hashFor(blockNumber, branch) {
  const value = BigInt(blockNumber) + BigInt(branch) * 1_000_000n;
  return `0x${value.toString(16).padStart(64, "0")}`;
}

function createFakePool() {
  const state = {
    last_synced_block: null,
    last_synced_hash: null,
  };
  const statements = [];
  const batchRows = [];
  let transactionSnapshot;

  const client = {
    async query(sql, values = []) {
      const statement = sql.replace(/\s+/g, " ").trim();
      statements.push(statement);

      if (statement === "BEGIN") {
        transactionSnapshot = { ...state };
      } else if (statement === "ROLLBACK") {
        Object.assign(state, transactionSnapshot);
      } else if (statement.startsWith("INSERT INTO blockchain_sync_state")) {
        if (state.last_synced_block === null) {
          state.last_synced_block = values[2];
          state.last_synced_hash = null;
        }
      } else if (statement.startsWith("SELECT last_synced_block")) {
        return { rows: [{ ...state }], rowCount: 1 };
      } else if (statement.startsWith("UPDATE blockchain_sync_state")) {
        state.last_synced_block = values[2];
        state.last_synced_hash = statement.includes("last_synced_hash = NULL")
          ? null
          : values[3];
      } else if (statement.startsWith("INSERT INTO honey_batches")) {
        batchRows.push(values);
      } else if (
        statement.startsWith("DELETE FROM traceability_events") ||
        statement.startsWith("DELETE FROM honey_batches") ||
        statement.startsWith("DELETE FROM stakeholders") ||
        statement.startsWith("INSERT INTO traceability_events") ||
        statement.startsWith("INSERT INTO stakeholders") ||
        statement.startsWith("SELECT pg_advisory_xact_lock") ||
        statement === "COMMIT"
      ) {
        return { rows: [], rowCount: 0 };
      } else {
        throw new Error(`Unexpected test query: ${statement}`);
      }

      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  return {
    pool: { connect: async () => client },
    state,
    statements,
    batchRows,
  };
}

test("sync confirms blocks and rebuilds the mirror when the cursor is reorganized", async () => {
  const { pool, state, statements } = createFakePool();
  const ranges = [];
  let branch = 0;
  const provider = {
    async getNetwork() {
      return { chainId: 31337n };
    },
    async getCode() {
      return "0x01";
    },
    async getBlockNumber() {
      return 105;
    },
    async getBlock(blockNumber) {
      return { hash: hashFor(blockNumber, branch) };
    },
    async getLogs({ fromBlock, toBlock }) {
      ranges.push([fromBlock, toBlock]);
      return [];
    },
  };
  const contract = {
    getFunction(name) {
      return async () => `0x${name.length.toString(16).padStart(64, "0")}`;
    },
  };
  const synchronizer = createSynchronizer(pool, { provider, contract });

  const firstSync = await synchronizer.syncOnce();
  assert.equal(firstSync.lastSyncedBlock, 103);
  assert.equal(state.last_synced_hash, hashFor(103, 0));
  assert.deepEqual(ranges, [
    [100, 101],
    [102, 103],
  ]);
  assert.ok(ranges.every(([, toBlock]) => toBlock <= 103));

  branch = 1;
  const secondSync = await synchronizer.syncOnce();

  assert.equal(secondSync.lastSyncedBlock, 103);
  assert.equal(state.last_synced_hash, hashFor(103, 1));
  assert.equal(
    statements.filter((statement) =>
      statement.startsWith("DELETE FROM ")
    ).length,
    3
  );
  assert.deepEqual(ranges.slice(2), [
    [100, 101],
    [102, 103],
  ]);
});

test("batch status comes from confirmed events rather than newer RPC state", async () => {
  const { pool, batchRows } = createFakePool();
  const eventInterface = new Interface(honeyTraceAbi);
  const beekeeper = "0x0000000000000000000000000000000000000002";
  const transactionHash = `0x${"a".repeat(64)}`;
  const created = eventInterface.encodeEventLog(
    eventInterface.getEvent("BatchCreated"),
    [1n, beekeeper, "Orange blossom", 500n]
  );
  const harvested = eventInterface.encodeEventLog(
    eventInterface.getEvent("TraceabilityEventRecorded"),
    [1n, 0n, beekeeper, 1_700_000_000n, "Valencia", "Harvested"]
  );
  const logs = [created, harvested].map((encoded, index) => ({
    ...encoded,
    blockNumber: 100,
    blockHash: hashFor(100, 0),
    transactionHash,
    index,
  }));
  const provider = {
    async getNetwork() {
      return { chainId: 31337n };
    },
    async getCode() {
      return "0x01";
    },
    async getBlockNumber() {
      return 103;
    },
    async getBlock(blockNumber) {
      return { hash: hashFor(blockNumber, 0) };
    },
    async getLogs() {
      return logs;
    },
  };
  const contract = {
    getFunction(name) {
      if (name === "getBatch") {
        return async () => [
          1n,
          beekeeper,
          "Orange blossom",
          "HIVE-012",
          1_700_000_000n,
          500n,
          "Valencia",
          3n,
          true,
        ];
      }
      return async () => `0x${name.length.toString(16).padStart(64, "0")}`;
    },
  };
  const synchronizer = createSynchronizer(pool, { provider, contract });

  await synchronizer.syncOnce();

  assert.equal(batchRows.length, 1);
  assert.equal(batchRows[0][9], 0);
  assert.equal(batchRows[0][10], 101);
  assert.notEqual(batchRows[0][9], 3);
});
