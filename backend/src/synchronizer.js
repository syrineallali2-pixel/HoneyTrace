import { Contract, Interface, JsonRpcProvider } from "ethers";

import { config } from "./config.js";
import { honeyTraceAbi } from "./chain/honeytrace-abi.js";

const logInterface = new Interface(honeyTraceAbi);
const watchedEvents = [
  "RoleGranted",
  "RoleRevoked",
  "BatchCreated",
  "TraceabilityEventRecorded",
];
const watchedTopics = watchedEvents.map(
  (eventName) => logInterface.getEvent(eventName).topicHash
);
const roleGetters = [
  ["DEFAULT_ADMIN_ROLE", "DEFAULT_ADMIN_ROLE"],
  ["BEEKEEPER_ROLE", "BEEKEEPER_ROLE"],
  ["PROCESSOR_ROLE", "PROCESSOR_ROLE"],
  ["DISTRIBUTOR_ROLE", "DISTRIBUTOR_ROLE"],
  ["RETAILER_ROLE", "RETAILER_ROLE"],
];

function assertBatch(batch, batchId) {
  if (!batch || batch.length < 9 || batch[8] !== true) {
    throw new Error(`The contract returned no existing batch ${batchId}.`);
  }
}

function parseLog(log) {
  const parsed = logInterface.parseLog({
    data: log.data,
    topics: log.topics,
  });

  if (!parsed) {
    throw new Error("The contract emitted an unrecognized synchronization log.");
  }

  return {
    log,
    name: parsed.name,
    args: parsed.args,
    logIndex: Number(log.index ?? log.logIndex),
  };
}

async function loadRoleNames(contract) {
  const roles = new Map();

  for (const [getter, roleName] of roleGetters) {
    const roleHash = await contract.getFunction(getter)();
    roles.set(String(roleHash).toLowerCase(), roleName);
  }

  return roles;
}

async function upsertBatch(
  client,
  contract,
  batchId,
  chainId,
  syncBlock,
  currentStatus
) {
  const batch = await contract.getFunction("getBatch")(batchId);
  assertBatch(batch, batchId);

  await client.query(
    `INSERT INTO honey_batches (
       chain_id, contract_address, batch_id, beekeeper_address, honey_type,
       hive_id, harvest_date, quantity_grams, origin_region, current_status,
       sync_block_number
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (chain_id, contract_address, batch_id) DO UPDATE SET
       beekeeper_address = EXCLUDED.beekeeper_address,
       honey_type = EXCLUDED.honey_type,
       hive_id = EXCLUDED.hive_id,
       harvest_date = EXCLUDED.harvest_date,
       quantity_grams = EXCLUDED.quantity_grams,
       origin_region = EXCLUDED.origin_region,
       current_status = EXCLUDED.current_status,
       sync_block_number = EXCLUDED.sync_block_number,
       updated_at = now()`,
    [
      chainId,
      config.contractAddress,
      batch[0].toString(),
      String(batch[1]).toLowerCase(),
      batch[2],
      batch[3],
      batch[4].toString(),
      batch[5].toString(),
      batch[6],
      currentStatus,
      syncBlock,
    ]
  );
}

async function applyLogs(client, contract, logs, roleNames, chainId, syncBlock) {
  const parsedLogs = logs.map(parseLog).sort((left, right) => {
    if (left.log.blockNumber !== right.log.blockNumber) {
      return left.log.blockNumber - right.log.blockNumber;
    }

    return left.logIndex - right.logIndex;
  });
  const batchStatuses = new Map();

  for (const event of parsedLogs) {
    if (event.name === "BatchCreated") {
      batchStatuses.set(event.args.batchId.toString(), 0);
    } else if (event.name === "TraceabilityEventRecorded") {
      batchStatuses.set(
        event.args.batchId.toString(),
        Number(event.args.stage)
      );
    }
  }

  for (const [batchId, currentStatus] of batchStatuses) {
    // Metadata is immutable; derive mutable status only from confirmed logs.
    await upsertBatch(
      client,
      contract,
      batchId,
      chainId,
      syncBlock,
      currentStatus
    );
  }

  let rolesApplied = 0;
  let traceEventsApplied = 0;

  for (const event of parsedLogs) {
    const blockNumber = event.log.blockNumber;

    if (event.name === "RoleGranted" || event.name === "RoleRevoked") {
      const roleHash = String(event.args.role).toLowerCase();
      const roleName = roleNames.get(roleHash);
      if (!roleName) continue;

      const isActive = event.name === "RoleGranted";
      const actor = String(event.args.sender).toLowerCase();
      const walletAddress = String(event.args.account).toLowerCase();

      await client.query(
        `INSERT INTO stakeholders (
           chain_id, contract_address, wallet_address, role_hash, role_name,
           is_active, granted_by, revoked_by, last_updated_block,
           last_updated_log_index
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (chain_id, contract_address, wallet_address, role_hash)
         DO UPDATE SET
           role_name = EXCLUDED.role_name,
           is_active = EXCLUDED.is_active,
           granted_by = CASE
             WHEN EXCLUDED.is_active THEN EXCLUDED.granted_by
             ELSE stakeholders.granted_by
           END,
           revoked_by = CASE
             WHEN EXCLUDED.is_active THEN NULL
             ELSE EXCLUDED.revoked_by
           END,
           last_updated_block = EXCLUDED.last_updated_block,
           last_updated_log_index = EXCLUDED.last_updated_log_index,
           updated_at = now()
         WHERE (EXCLUDED.last_updated_block, EXCLUDED.last_updated_log_index)
           >= (stakeholders.last_updated_block, stakeholders.last_updated_log_index)`,
        [
          chainId,
          config.contractAddress,
          walletAddress,
          roleHash,
          roleName,
          isActive,
          isActive ? actor : null,
          isActive ? null : actor,
          blockNumber,
          event.logIndex,
        ]
      );
      rolesApplied += 1;
    }

    if (event.name === "TraceabilityEventRecorded") {
      await client.query(
        `INSERT INTO traceability_events (
           chain_id, contract_address, batch_id, stage, actor_address,
           event_timestamp, location, notes, block_number, transaction_hash,
           log_index
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (chain_id, contract_address, transaction_hash, log_index)
         DO UPDATE SET
           batch_id = EXCLUDED.batch_id,
           stage = EXCLUDED.stage,
           actor_address = EXCLUDED.actor_address,
           event_timestamp = EXCLUDED.event_timestamp,
           location = EXCLUDED.location,
           notes = EXCLUDED.notes,
           block_number = EXCLUDED.block_number`,
        [
          chainId,
          config.contractAddress,
          event.args.batchId.toString(),
          Number(event.args.stage),
          String(event.args.actor).toLowerCase(),
          event.args.timestamp.toString(),
          event.args.location,
          event.args.notes,
          blockNumber,
          event.log.transactionHash.toLowerCase(),
          event.logIndex,
        ]
      );
      traceEventsApplied += 1;
    }
  }

  return {
    logsProcessed: parsedLogs.length,
    batchesUpserted: batchStatuses.size,
    rolesApplied,
    traceEventsApplied,
  };
}

export function createSynchronizer(
  pool,
  { provider: suppliedProvider, contract: suppliedContract } = {}
) {
  const provider =
    suppliedProvider ?? new JsonRpcProvider(config.chainRpcUrl);
  const contract =
    suppliedContract ??
    new Contract(config.contractAddress, honeyTraceAbi, provider);
  let inFlight = null;
  const status = {
    state: "waiting",
    chainId: null,
    lastSyncedBlock: null,
    lastSuccessfulSyncAt: null,
    lastError: null,
  };

  async function synchronize() {
    status.state = "syncing";
    status.lastError = null;

    const network = await provider.getNetwork();
    if (network.chainId !== config.expectedChainId) {
      throw new Error(
        `Configured chain ID ${config.expectedChainId} does not match RPC chain ID ${network.chainId}.`
      );
    }

    const code = await provider.getCode(config.contractAddress);
    if (code === "0x") {
      throw new Error(
        `HoneyTrace contract code was not found at ${config.contractAddress}.`
      );
    }

    const roleNames = await loadRoleNames(contract);
    const latestBlock = await provider.getBlockNumber();
    const finalizedBlock = Math.max(
      config.syncStartBlock - 1,
      latestBlock - config.syncConfirmations
    );
    const chainId = network.chainId.toString();
    const totals = {
      logsProcessed: 0,
      batchesUpserted: 0,
      rolesApplied: 0,
      traceEventsApplied: 0,
    };

    while (true) {
      const client = await pool.connect();
      let committed = false;

      try {
        await client.query("BEGIN");
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [`${chainId}:${config.contractAddress}`]
        );
        await client.query(
          `INSERT INTO blockchain_sync_state (
             chain_id, contract_address, last_synced_block, last_synced_hash
           ) VALUES ($1, $2, $3, NULL)
           ON CONFLICT (chain_id, contract_address) DO NOTHING`,
          [chainId, config.contractAddress, config.syncStartBlock - 1]
        );

        const stateResult = await client.query(
          `SELECT last_synced_block, last_synced_hash
           FROM blockchain_sync_state
           WHERE chain_id = $1 AND contract_address = $2`,
          [chainId, config.contractAddress]
        );
        let lastSyncedBlock = Number(stateResult.rows[0].last_synced_block);
        let lastSyncedHash = stateResult.rows[0].last_synced_hash;

        if (lastSyncedBlock >= config.syncStartBlock) {
          const canonicalHash = await getBlockHash(provider, lastSyncedBlock);
          if (
            !lastSyncedHash ||
            canonicalHash !== lastSyncedHash.toLowerCase() ||
            lastSyncedBlock > finalizedBlock
          ) {
            await clearContractMirror(client, chainId);
            await client.query(
              `UPDATE blockchain_sync_state
               SET last_synced_block = $3, last_synced_hash = NULL,
                   updated_at = now()
               WHERE chain_id = $1 AND contract_address = $2`,
              [chainId, config.contractAddress, config.syncStartBlock - 1]
            );
            lastSyncedBlock = config.syncStartBlock - 1;
            lastSyncedHash = null;
          }
        }

        const fromBlock = lastSyncedBlock + 1;

        if (fromBlock > finalizedBlock) {
          status.lastSyncedBlock = lastSyncedBlock;
          await client.query("COMMIT");
          committed = true;
          break;
        }

        const toBlock = Math.min(
          finalizedBlock,
          fromBlock + config.syncRangeSize - 1
        );
        if (fromBlock > config.syncStartBlock && lastSyncedHash) {
          const previousBlockHash = await getBlockHash(
            provider,
            fromBlock - 1
          );
          if (previousBlockHash !== lastSyncedHash.toLowerCase()) {
            throw new Error(
              "The chain changed during synchronization; retrying from the last confirmed cursor."
            );
          }
        }
        const anchorHashBefore = await getBlockHash(provider, toBlock);
        if (!anchorHashBefore) {
          throw new Error(`The RPC did not return block ${toBlock}.`);
        }
        const logs = await provider.getLogs({
          address: config.contractAddress,
          fromBlock,
          toBlock,
          topics: [watchedTopics],
        });
        await verifyLogBlockHashes(provider, logs);
        const anchorHashAfter = await getBlockHash(provider, toBlock);
        if (!anchorHashAfter || anchorHashBefore !== anchorHashAfter) {
          throw new Error(
            "The chain changed while reading a synchronization range; the range was not committed."
          );
        }
        const chunkTotals = await applyLogs(
          client,
          contract,
          logs,
          roleNames,
          chainId,
          toBlock
        );

        await client.query(
          `UPDATE blockchain_sync_state
           SET last_synced_block = $3, last_synced_hash = $4,
               updated_at = now()
           WHERE chain_id = $1 AND contract_address = $2`,
          [chainId, config.contractAddress, toBlock, anchorHashAfter]
        );
        await client.query("COMMIT");
        committed = true;

        for (const key of Object.keys(totals)) {
          totals[key] += chunkTotals[key];
        }
        status.lastSyncedBlock = toBlock;

        if (toBlock >= finalizedBlock) break;
      } catch (error) {
        if (!committed) {
          await client.query("ROLLBACK");
        }
        throw error;
      } finally {
        client.release();
      }
    }

    status.state = "ready";
    status.chainId = chainId;
    status.lastSuccessfulSyncAt = new Date().toISOString();
    status.lastError = null;

    return {
      chainId,
      latestBlock,
      ...totals,
      lastSyncedBlock: status.lastSyncedBlock,
    };
  }

  async function getBlockHash(provider, blockNumber) {
    const block = await provider.getBlock(blockNumber);
    return block?.hash?.toLowerCase() ?? null;
  }

  async function verifyLogBlockHashes(provider, logs) {
    const blockHashes = new Map();
    for (const log of logs) {
      const blockNumber = log.blockNumber;
      let canonicalHash = blockHashes.get(blockNumber);
      if (!canonicalHash) {
        canonicalHash = await getBlockHash(provider, blockNumber);
        blockHashes.set(blockNumber, canonicalHash);
      }

      if (
        typeof log.blockHash !== "string" ||
        canonicalHash !== log.blockHash.toLowerCase()
      ) {
        throw new Error(
          `A synchronization log in block ${blockNumber} is no longer canonical.`
        );
      }
    }
  }

  async function clearContractMirror(client, chainId) {
    await client.query(
      `DELETE FROM traceability_events
       WHERE chain_id = $1 AND contract_address = $2`,
      [chainId, config.contractAddress]
    );
    await client.query(
      `DELETE FROM honey_batches
       WHERE chain_id = $1 AND contract_address = $2`,
      [chainId, config.contractAddress]
    );
    await client.query(
      `DELETE FROM stakeholders
       WHERE chain_id = $1 AND contract_address = $2`,
      [chainId, config.contractAddress]
    );
  }

  async function syncOnce() {
    if (inFlight) return inFlight;

    inFlight = synchronize()
      .catch((error) => {
        status.state = "error";
        status.lastError =
          error instanceof Error ? error.message : "Unknown synchronization error.";
        throw error;
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  return {
    provider,
    syncOnce,
    getStatus: () => ({ ...status }),
  };
}
