
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  BrowserProvider,
  Contract,
  isAddress,
  type TransactionReceipt,
} from "ethers";

import { HONEYTRACE_ABI } from "../blockchain/abi";

import {
  HONEYTRACE_ADDRESS,
  EXPECTED_CHAIN_ID,
  LOCAL_RPC_URL,
  NETWORK_NAME,
} from "../blockchain/config";
import { parseHoneyBatch } from "../blockchain/batch";
import type { HoneyBatch } from "../types/batch";
import type { AppRole, StakeholderRole } from "../types/roles";

interface WalletState {
  address: string | null;
  chainId: number | null;
  roles: AppRole[];
  isConnecting: boolean;
  error: string | null;
}

interface WalletContextType extends WalletState {
  isConnected: boolean;
  isCorrectNetwork: boolean;
  batches: HoneyBatch[];
  refreshBatches: () => Promise<HoneyBatch[]>;
  connectWallet: () => Promise<AppRole[]>;
  switchNetwork: () => Promise<void>;
  createHoneyBatch: (
    honeyType: string,
    hiveId: string,
    harvestDate: number,
    quantityGrams: string,
    originRegion: string
  ) => Promise<bigint>;
  recordBatchStage: (
    stage: "processing" | "shipment" | "reception",
    batchId: string,
    location: string,
    notes: string
  ) => Promise<void>;
  registerStakeholder: (
    account: string,
    role: StakeholderRole
  ) => Promise<void>;
}

const initialState: WalletState = {
  address: null,
  chainId: null,
  roles: [],
  isConnecting: false,
  error: null,
};

const WalletContext = createContext<WalletContextType | null>(null);

const ROLE_GETTERS = [
  ["admin", "DEFAULT_ADMIN_ROLE"],
  ["beekeeper", "BEEKEEPER_ROLE"],
  ["processor", "PROCESSOR_ROLE"],
  ["distributor", "DISTRIBUTOR_ROLE"],
  ["retailer", "RETAILER_ROLE"],
] as const;

const STAKEHOLDER_ROLE_GETTERS = {
  beekeeper: "BEEKEEPER_ROLE",
  processor: "PROCESSOR_ROLE",
  distributor: "DISTRIBUTOR_ROLE",
  retailer: "RETAILER_ROLE",
} as const satisfies Record<StakeholderRole, string>;

const BATCH_STAGE_METHODS = {
  processing: "recordProcessing",
  shipment: "recordShipment",
  reception: "recordReception",
} as const;

export function WalletProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [wallet, setWallet] = useState<WalletState>(initialState);
  const [batches, setBatches] = useState<HoneyBatch[]>([]);

  // =========================================
  // LOAD ACCOUNT AND READ BLOCKCHAIN ROLES
  // =========================================

  const refreshBatches = useCallback(async (): Promise<HoneyBatch[]> => {
    if (!window.ethereum) {
      setBatches([]);
      throw new Error("MetaMask is not installed.");
    }

    const provider = new BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();

    if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
      setBatches([]);
      throw new Error(`Switch to ${NETWORK_NAME} to load batches.`);
    }

    const code = await provider.getCode(HONEYTRACE_ADDRESS);

    if (code === "0x") {
      setBatches([]);
      throw new Error(
        "HoneyTrace contract not found. Check the deployment address."
      );
    }

    const contract = new Contract(
      HONEYTRACE_ADDRESS,
      HONEYTRACE_ABI,
      provider
    );
    const countValue: unknown = await contract.getFunction("batchCount")();

    if (typeof countValue !== "bigint") {
      throw new Error("The contract returned an invalid batch count.");
    }

    const count = Number(countValue);

    if (!Number.isSafeInteger(count)) {
      throw new Error("The number of batches is too large to display.");
    }

    const loadedBatches: HoneyBatch[] = [];
    const pageSize = 25;

    for (let firstId = 1; firstId <= count; firstId += pageSize) {
      const lastId = Math.min(firstId + pageSize - 1, count);
      const page = await Promise.all(
        Array.from(
          { length: lastId - firstId + 1 },
          async (_, index) => {
            const batch = await contract.getFunction("getBatch")(
              BigInt(firstId + index)
            );

            return parseHoneyBatch(batch);
          }
        )
      );
      loadedBatches.push(...page);
    }

    setBatches(loadedBatches);
    return loadedBatches;
  }, []);


  const loadAccount = useCallback(async (
    address: string
  ): Promise<AppRole[]> => {

    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    const provider = new BrowserProvider(window.ethereum);

    // Check network

    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);

    if (chainId !== EXPECTED_CHAIN_ID) {
      setWallet({
        address,
        chainId,
        roles: [],
        isConnecting: false,
        error: `Wrong network. Switch to ${NETWORK_NAME}.`,
      });

      return [];
    }

    // Make sure the contract actually exists on this chain

    const code = await provider.getCode(HONEYTRACE_ADDRESS);

    if (code === "0x") {
      throw new Error(
        "HoneyTrace contract not found. Check the deployment address."
      );
    }

    // Read smart contract

    const contract = new Contract(
      HONEYTRACE_ADDRESS,
      HONEYTRACE_ABI,
      provider
    );

    // Check each role against the connected wallet

    const checks = await Promise.all(
      ROLE_GETTERS.map(async ([role, getter]) => {

        const roleId = await contract.getFunction(getter)();

        const hasRole = await contract.getFunction("hasRole")(
          roleId,
          address
        );

        return {
          role,
          hasRole: Boolean(hasRole),
        };
      })
    );

    const roles: AppRole[] = checks
      .filter((item) => item.hasRole)
      .map((item) => item.role);

    setWallet({
      address,
      chainId,
      roles,
      isConnecting: false,
      error: null,
    });

    return roles;
  }, []);


  // =========================================
  // CONNECT WALLET
  // =========================================

  const connectWallet = useCallback(async (): Promise<AppRole[]> => {

    if (!window.ethereum) {
      setWallet((previous) => ({
        ...previous,
        error: "Please install MetaMask first.",
      }));

      return [];
    }

    setWallet((previous) => ({
      ...previous,
      isConnecting: true,
      error: null,
    }));

    try {

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      }) as string[];

      if (!accounts.length) {
        throw new Error("No wallet account was selected.");
      }

      return await loadAccount(accounts[0]);

    } catch (error) {

      const message =
        error instanceof Error
          ? error.message
          : "Wallet connection failed.";

      setWallet((previous) => ({
        ...previous,
        isConnecting: false,
        error: message,
      }));

      return [];

    }

  }, [loadAccount]);


  // =========================================
  // SWITCH TO THE CONFIGURED NETWORK
  // =========================================

  const switchNetwork = useCallback(async () => {

    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{
          chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}`,
        }],
      });

    } catch (error) {

      const code = (error as { code?: number }).code;

      if (code !== 4902) {
        throw error;
      }

      if (EXPECTED_CHAIN_ID !== 31337) {
        throw new Error(
          `Add ${NETWORK_NAME} (chain ID ${EXPECTED_CHAIN_ID}) to MetaMask, then retry.`
        );
      }

      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}`,
          chainName: NETWORK_NAME,
          nativeCurrency: {
            name: "Ether",
            symbol: "ETH",
            decimals: 18,
          },
          rpcUrls: [LOCAL_RPC_URL],
        }],
      });
    }

  }, []);


  const createHoneyBatch = useCallback(async (
    honeyType: string,
    hiveId: string,
    harvestDate: number,
    quantityGrams: string,
    originRegion: string
  ): Promise<bigint> => {

    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    const quantity = quantityGrams.trim();

    if (!/^[1-9]\d*$/.test(quantity)) {
      throw new Error("Quantity must be a positive whole number of grams.");
    }

    const provider = new BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();

    if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
      throw new Error(`Switch to ${NETWORK_NAME} before creating a batch.`);
    }

    const code = await provider.getCode(HONEYTRACE_ADDRESS);

    if (code === "0x") {
      throw new Error(
        "HoneyTrace contract not found. Check the deployment address."
      );
    }

    const signer = await provider.getSigner();
    const contract = new Contract(
      HONEYTRACE_ADDRESS,
      HONEYTRACE_ABI,
      signer
    );
    const transaction = await contract.getFunction("createBatch")(
      honeyType.trim(),
      hiveId.trim(),
      BigInt(harvestDate),
      BigInt(quantity),
      originRegion.trim()
    );
    const receipt: TransactionReceipt | null = await transaction.wait();

    if (!receipt) {
      throw new Error("Batch transaction was not confirmed.");
    }

    const batchCreatedEvent = receipt.logs
      .filter(
        (log) =>
          log.address.toLowerCase() === HONEYTRACE_ADDRESS.toLowerCase()
      )
      .map((log) => contract.interface.parseLog(log))
      .find((event) => event?.name === "BatchCreated");

    if (batchCreatedEvent) {
      const batchId: unknown = batchCreatedEvent.args[0];

      if (typeof batchId === "bigint") {
        return batchId;
      }
    }

    throw new Error("Batch was created, but its ID could not be read.");
  }, []);


  const recordBatchStage = useCallback(async (
    stage: "processing" | "shipment" | "reception",
    batchId: string,
    location: string,
    notes: string
  ) => {

    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    const normalizedBatchId = batchId.trim();

    if (!/^[1-9]\d*$/.test(normalizedBatchId)) {
      throw new Error("Enter a valid positive batch ID.");
    }

    const provider = new BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();

    if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
      throw new Error(`Switch to ${NETWORK_NAME} before recording this step.`);
    }

    const code = await provider.getCode(HONEYTRACE_ADDRESS);

    if (code === "0x") {
      throw new Error(
        "HoneyTrace contract not found. Check the deployment address."
      );
    }

    const signer = await provider.getSigner();
    const contract = new Contract(
      HONEYTRACE_ADDRESS,
      HONEYTRACE_ABI,
      signer
    );
    const transaction = await contract.getFunction(
      BATCH_STAGE_METHODS[stage]
    )(
      BigInt(normalizedBatchId),
      location.trim(),
      notes.trim()
    );
    const receipt = await transaction.wait();

    if (!receipt) {
      throw new Error("Transaction was not confirmed.");
    }
  }, []);


  const registerStakeholder = useCallback(async (
    account: string,
    role: StakeholderRole
  ) => {

    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    if (!isAddress(account)) {
      throw new Error("Enter a valid wallet address.");
    }

    const provider = new BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();

    if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
      throw new Error(`Switch to ${NETWORK_NAME} before registering a stakeholder.`);
    }

    const code = await provider.getCode(HONEYTRACE_ADDRESS);

    if (code === "0x") {
      throw new Error(
        "HoneyTrace contract not found. Check the deployment address."
      );
    }

    const signer = await provider.getSigner();
    const contract = new Contract(
      HONEYTRACE_ADDRESS,
      HONEYTRACE_ABI,
      signer
    );
    const roleId = await contract.getFunction(
      STAKEHOLDER_ROLE_GETTERS[role]
    )();
    const transaction = await contract.getFunction("registerStakeholder")(
      account,
      roleId
    );

    await transaction.wait();
  }, []);


  // =========================================
  // AUTOMATIC WALLET STATE SYNCHRONIZATION
  // =========================================

  useEffect(() => {

    const ethereum = window.ethereum;

    if (!ethereum) return;

    // Do not request permission automatically.
    // Only check accounts already authorized.

    const checkExistingConnection = async () => {

      try {

        const accounts = await ethereum.request({
          method: "eth_accounts",
        }) as string[];

        if (accounts.length > 0) {
          await loadAccount(accounts[0]);
        }

      } catch (error) {
        console.error("Wallet initialization failed:", error);
      }

    };

    const handleAccountsChanged = (accounts: string[]) => {

      if (!accounts.length) {
        setWallet(initialState);
        return;
      }

      void loadAccount(accounts[0]);
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);

    void checkExistingConnection();

    return () => {
      ethereum.removeListener(
        "accountsChanged",
        handleAccountsChanged
      );

      ethereum.removeListener(
        "chainChanged",
        handleChainChanged
      );
    };

  }, [loadAccount]);


  const value: WalletContextType = {
    ...wallet,
    isConnected: wallet.address !== null,
    isCorrectNetwork: wallet.chainId === EXPECTED_CHAIN_ID,
    batches,
    refreshBatches,
    connectWallet,
    switchNetwork,
    createHoneyBatch,
    recordBatchStage,
    registerStakeholder,
  };

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
}


// =========================================
// SHARED WALLET HOOK
// =========================================

export function useWallet() {

  const context = useContext(WalletContext);

  if (!context) {
    throw new Error(
      "useWallet must be used inside WalletProvider."
    );
  }

  return context;
}
