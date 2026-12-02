import { isAddress } from "ethers";

const LOCAL_HONEYTRACE_ADDRESS =
  "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const configuredChainId = import.meta.env.VITE_CHAIN_ID?.trim();
const chainId = configuredChainId ? Number(configuredChainId) : 31337;

if (!Number.isSafeInteger(chainId) || chainId <= 0) {
  throw new Error("VITE_CHAIN_ID must be a positive safe integer.");
}

const configuredAddress = import.meta.env.VITE_HONEYTRACE_ADDRESS?.trim();
if (chainId !== 31337 && !configuredAddress) {
  throw new Error(
    "VITE_HONEYTRACE_ADDRESS is required when using a non-local network."
  );
}

export const HONEYTRACE_ADDRESS =
  configuredAddress || LOCAL_HONEYTRACE_ADDRESS;
if (!isAddress(HONEYTRACE_ADDRESS)) {
  throw new Error("VITE_HONEYTRACE_ADDRESS must be a valid contract address.");
}

export const EXPECTED_CHAIN_ID = chainId;
const networkNameByChainId: Record<number, string> = {
  31337: "HoneyTrace Local",
  11155111: "Sepolia",
};
export const NETWORK_NAME =
  import.meta.env.VITE_NETWORK_NAME?.trim() ||
  networkNameByChainId[EXPECTED_CHAIN_ID] ||
  `Chain ${EXPECTED_CHAIN_ID}`;
export const LOCAL_RPC_URL = "http://127.0.0.1:8545";
