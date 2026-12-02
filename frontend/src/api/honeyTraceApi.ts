import type {
  TraceabilityEvent,
  VerifiedHoneyBatch,
} from "../blockchain/batch";
import type { BatchStatus, HoneyBatch } from "../types/batch";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

const batchStatusByName: Record<string, BatchStatus> = {
  HARVESTED: 0,
  PROCESSED: 1,
  SHIPPED: 2,
  RECEIVED: 3,
};

export interface ApiStakeholder {
  walletAddress: string;
  role: string;
  active: boolean;
  lastUpdatedBlock: string;
}

export class HoneyTraceApiError extends Error {
  readonly status: number | null;

  constructor(
    message: string,
    status: number | null = null
  ) {
    super(message);
    this.name = "HoneyTraceApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function getJson(
  path: string,
  signal?: AbortSignal
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    throw new HoneyTraceApiError(
      "The HoneyTrace API is unavailable. Check the backend service and its frontend API routing configuration."
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : `The HoneyTrace API request failed (${response.status}).`;
    throw new HoneyTraceApiError(message, response.status);
  }

  return payload;
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new HoneyTraceApiError(`The API returned an invalid ${label}.`);
  }
  return value;
}

function requireString(
  record: Record<string, unknown>,
  field: string,
  label: string
): string {
  const value = record[field];
  if (typeof value !== "string") {
    throw new HoneyTraceApiError(`The API returned an invalid ${label}.`);
  }
  return value;
}

function parseUnsignedBigInt(
  record: Record<string, unknown>,
  field: string,
  label: string
): bigint {
  const value = record[field];
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new HoneyTraceApiError(`The API returned an invalid ${label}.`);
  }
  return BigInt(value);
}

function parseHoneyBatch(value: unknown): HoneyBatch {
  const record = requireRecord(value, "batch record");
  const batchId = parseUnsignedBigInt(record, "id", "batch ID");
  const statusName = requireString(record, "status", "batch status");
  const status = batchStatusByName[statusName];

  if (batchId <= 0n || status === undefined) {
    throw new HoneyTraceApiError("The API returned an invalid batch record.");
  }

  return {
    id: batchId,
    beekeeper: requireString(record, "beekeeper", "beekeeper address"),
    honeyType: requireString(record, "honeyType", "honey type"),
    hiveId: requireString(record, "hiveId", "hive ID"),
    harvestDate: parseUnsignedBigInt(record, "harvestDate", "harvest date"),
    quantityGrams: parseUnsignedBigInt(
      record,
      "quantityGrams",
      "batch quantity"
    ),
    originRegion: requireString(record, "originRegion", "origin region"),
    status,
  };
}

function parseHistoryEvent(value: unknown): TraceabilityEvent {
  const record = requireRecord(value, "traceability event");
  const stageName = requireString(record, "stage", "traceability stage");
  const stage = batchStatusByName[stageName];

  if (stage === undefined) {
    throw new HoneyTraceApiError(
      "The API returned an invalid traceability stage."
    );
  }

  return {
    stage,
    actor: requireString(record, "actor", "traceability actor"),
    timestamp: parseUnsignedBigInt(record, "timestamp", "event timestamp"),
    location: requireString(record, "location", "event location"),
    notes: requireString(record, "notes", "event notes"),
  };
}

export async function getStakeholders(
  signal?: AbortSignal
): Promise<ApiStakeholder[]> {
  const payload = await getJson("/api/stakeholders", signal);
  if (!Array.isArray(payload)) {
    throw new HoneyTraceApiError("The API returned an invalid stakeholder list.");
  }

  return payload.map((value) => {
    const record = requireRecord(value, "stakeholder record");
    const active = record.active;
    if (typeof active !== "boolean") {
      throw new HoneyTraceApiError("The API returned an invalid stakeholder status.");
    }

    return {
      walletAddress: requireString(
        record,
        "walletAddress",
        "stakeholder address"
      ),
      role: requireString(record, "role", "stakeholder role"),
      active,
      lastUpdatedBlock: requireString(
        record,
        "lastUpdatedBlock",
        "stakeholder update block"
      ),
    };
  });
}

export async function getBatches(signal?: AbortSignal): Promise<HoneyBatch[]> {
  const payload = await getJson("/api/batches", signal);
  if (!Array.isArray(payload)) {
    throw new HoneyTraceApiError("The API returned an invalid batch list.");
  }
  return payload.map(parseHoneyBatch);
}

export async function getBatch(
  batchId: string,
  signal?: AbortSignal
): Promise<VerifiedHoneyBatch> {
  const payload = requireRecord(
    await getJson(`/api/batches/${encodeURIComponent(batchId)}`, signal),
    "batch details"
  );
  if (!Array.isArray(payload.history)) {
    throw new HoneyTraceApiError("The API returned an invalid batch history.");
  }

  return {
    batch: parseHoneyBatch(payload.batch),
    history: payload.history.map(parseHistoryEvent),
  };
}
