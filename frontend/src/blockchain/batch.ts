import { getBatch, HoneyTraceApiError } from "../api/honeyTraceApi";

import type { BatchStatus, HoneyBatch } from "../types/batch";

export interface TraceabilityEvent {
  stage: BatchStatus;
  actor: string;
  timestamp: bigint;
  location: string;
  notes: string;
}

export interface VerifiedHoneyBatch {
  batch: HoneyBatch;
  history: TraceabilityEvent[];
}

export class BatchNotFoundError extends Error {
  constructor(batchId: string) {
    super(`HoneyTrace batch ${batchId} was not found.`);
    this.name = "BatchNotFoundError";
  }
}

function isBatchStatus(status: number): status is BatchStatus {
  return Number.isInteger(status) && status >= 0 && status <= 3;
}

export function parseHoneyBatch(value: unknown): HoneyBatch {
  if (!Array.isArray(value) || value.length < 9) {
    throw new Error("The contract returned an invalid batch record.");
  }

  const id: unknown = value[0];
  const beekeeper: unknown = value[1];
  const honeyType: unknown = value[2];
  const hiveId: unknown = value[3];
  const harvestDate: unknown = value[4];
  const quantityGrams: unknown = value[5];
  const originRegion: unknown = value[6];
  const statusValue: unknown = value[7];
  const exists: unknown = value[8];
  const status =
    typeof statusValue === "bigint" ? Number(statusValue) : statusValue;

  if (
    typeof id !== "bigint" ||
    typeof beekeeper !== "string" ||
    typeof honeyType !== "string" ||
    typeof hiveId !== "string" ||
    typeof harvestDate !== "bigint" ||
    typeof quantityGrams !== "bigint" ||
    typeof originRegion !== "string" ||
    typeof status !== "number" ||
    !isBatchStatus(status) ||
    exists !== true
  ) {
    throw new Error("The contract returned an invalid batch record.");
  }

  return {
    id,
    beekeeper,
    honeyType,
    hiveId,
    harvestDate,
    quantityGrams,
    originRegion,
    status,
  };
}

export async function fetchPublicBatch(
  batchId: string,
  signal?: AbortSignal
): Promise<VerifiedHoneyBatch> {
  if (
    !/^[1-9]\d{0,77}$/.test(batchId) ||
    BigInt(batchId) > (1n << 256n) - 1n
  ) {
    throw new BatchNotFoundError(batchId);
  }

  try {
    return await getBatch(batchId, signal);
  } catch (error) {
    if (error instanceof HoneyTraceApiError && error.status === 404) {
      throw new BatchNotFoundError(batchId);
    }
    throw error;
  }
}
