import { isAddress } from "ethers";

function readInteger(name, fallback, { minimum = 0 } = {}) {
  const value = process.env[name] ?? String(fallback);

  if (!/^(0|[1-9]\d*)$/.test(value)) {
    throw new Error(`${name} must be a non-negative integer.`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) {
    throw new Error(`${name} is outside the supported range.`);
  }

  return number;
}

const contractAddress = process.env.HONEYTRACE_ADDRESS;
if (!contractAddress || !isAddress(contractAddress)) {
  throw new Error("HONEYTRACE_ADDRESS must be a valid deployed contract address.");
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for the HoneyTrace backend.");
}

const migrationDatabaseUrl = process.env.DATABASE_URL_UNPOOLED;
if (!migrationDatabaseUrl) {
  throw new Error(
    "DATABASE_URL_UNPOOLED is required to run migrations over a direct Neon connection."
  );
}

export const config = Object.freeze({
  port: readInteger("PORT", 3001, { minimum: 1 }),
  chainRpcUrl: process.env.CHAIN_RPC_URL ?? "http://127.0.0.1:8545",
  contractAddress: contractAddress.toLowerCase(),
  expectedChainId: BigInt(process.env.EXPECTED_CHAIN_ID ?? "31337"),
  syncStartBlock: readInteger("SYNC_START_BLOCK", 0),
  syncConfirmations: readInteger("SYNC_CONFIRMATIONS", 0),
  syncRangeSize: readInteger("SYNC_RANGE_SIZE", 1000, { minimum: 1 }),
  syncIntervalMs: readInteger("SYNC_INTERVAL_MS", 5000, { minimum: 1000 }),
  databaseUrl,
  migrationDatabaseUrl,
});
