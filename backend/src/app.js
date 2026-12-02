import express from "express";

import { config } from "./config.js";

const batchStatuses = ["HARVESTED", "PROCESSED", "SHIPPED", "RECEIVED"];
const maxUint256 = (1n << 256n) - 1n;
const localFrontendOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);

function mapBatch(row) {
  return {
    id: row.batch_id,
    beekeeper: row.beekeeper_address,
    honeyType: row.honey_type,
    hiveId: row.hive_id,
    harvestDate: row.harvest_date,
    quantityGrams: row.quantity_grams,
    originRegion: row.origin_region,
    status: batchStatuses[row.current_status],
  };
}

export function createApp({ pool, synchronizer }) {
  const app = express();
  app.disable("x-powered-by");
  app.use((request, response, next) => {
    const origin = request.get("origin");

    if (origin && localFrontendOrigins.has(origin)) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
      response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", "Accept, Content-Type");
    }

    if (request.method === "OPTIONS") {
      response.sendStatus(origin && localFrontendOrigins.has(origin) ? 204 : 403);
      return;
    }

    next();
  });
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", async (_request, response, next) => {
    try {
      await pool.query("SELECT 1");
      const syncStatus = synchronizer.getStatus();
      const isReady = syncStatus.state === "ready";

      response.status(isReady ? 200 : 503).json({
        status: isReady ? "ok" : "degraded",
        database: "connected",
        chainSync: syncStatus,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/sync/status", (_request, response) => {
    response.json(synchronizer.getStatus());
  });

  app.get("/api/stakeholders", async (_request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT wallet_address, role_name, is_active, last_updated_block
         FROM stakeholders
         WHERE chain_id = $1 AND contract_address = $2
         ORDER BY role_name, wallet_address`,
        [config.expectedChainId.toString(), config.contractAddress]
      );

      response.json(
        result.rows.map((row) => ({
          walletAddress: row.wallet_address,
          role: row.role_name,
          active: row.is_active,
          lastUpdatedBlock: row.last_updated_block,
        }))
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/batches", async (_request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT batch_id::text, beekeeper_address, honey_type, hive_id,
                harvest_date::text, quantity_grams::text, origin_region,
                current_status
         FROM honey_batches
         WHERE chain_id = $1 AND contract_address = $2
         ORDER BY batch_id DESC
         LIMIT 500`,
        [config.expectedChainId.toString(), config.contractAddress]
      );

      response.json(result.rows.map(mapBatch));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/batches/:batchId", async (request, response, next) => {
    const { batchId } = request.params;
    if (
      !/^[1-9]\d{0,77}$/.test(batchId) ||
      BigInt(batchId) > maxUint256
    ) {
      response.status(400).json({ error: "Batch ID must be a positive uint256." });
      return;
    }

    try {
      const [batchResult, eventsResult] = await Promise.all([
        pool.query(
          `SELECT batch_id::text, beekeeper_address, honey_type, hive_id,
                  harvest_date::text, quantity_grams::text, origin_region,
                  current_status
           FROM honey_batches
           WHERE chain_id = $1 AND contract_address = $2 AND batch_id = $3`,
          [
            config.expectedChainId.toString(),
            config.contractAddress,
            batchId,
          ]
        ),
        pool.query(
          `SELECT stage, actor_address, event_timestamp::text, location, notes,
                  block_number, transaction_hash, log_index
           FROM traceability_events
           WHERE chain_id = $1 AND contract_address = $2 AND batch_id = $3
           ORDER BY block_number, log_index`,
          [
            config.expectedChainId.toString(),
            config.contractAddress,
            batchId,
          ]
        ),
      ]);

      if (batchResult.rowCount === 0) {
        response.status(404).json({ error: "HoneyTrace batch was not found." });
        return;
      }

      response.json({
        batch: mapBatch(batchResult.rows[0]),
        history: eventsResult.rows.map((event) => ({
          stage: batchStatuses[event.stage],
          actor: event.actor_address,
          timestamp: event.event_timestamp,
          location: event.location,
          notes: event.notes,
          blockNumber: event.block_number,
          transactionHash: event.transaction_hash,
          logIndex: event.log_index,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _request, response, _next) => {
    console.error("HoneyTrace API request failed:", error.message);
    response.status(500).json({ error: "The HoneyTrace backend request failed." });
  });

  return app;
}
