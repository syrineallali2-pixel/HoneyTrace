<p align="center">
  <img src="./honeytrace.png" alt="HoneyTrace application preview" width="100%" />
</p>

<h1 align="center">HoneyTrace</h1>

<p align="center"><strong>Blockchain-Powered Honey Traceability</strong></p>

<p align="center">From the apiary to the consumer — every handoff recorded and verifiable.</p>

<p align="center">
  <a href="https://honey-trace-dun.vercel.app/">Live application</a> ·
  <a href="https://honeytrace-api.onrender.com/health">API health</a> ·
  <a href="https://sepolia.etherscan.io/address/0x6484B57bb58877aeBbe02906FbCAb27BCadd9d94">Sepolia contract</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Solidity-0.8.34-black?logo=solidity" alt="Solidity" />
  <img src="https://img.shields.io/badge/Hardhat-3-yellow?logo=ethereum" alt="Hardhat 3" />
  <img src="https://img.shields.io/badge/React-TypeScript-blue?logo=react" alt="React and TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs" alt="Node.js" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql" alt="PostgreSQL" />
</p>

---

## Overview

HoneyTrace is a blockchain-based decentralized application (DApp) designed to bring transparency and traceability to the honey supply chain.

It records the journey of a honey batch across four stakeholder stages: **harvesting, processing, shipping and reception**. Each operation is recorded on Ethereum Sepolia, creating a chronological, publicly verifiable history.

Consumers can scan a QR code attached to a honey product and inspect its origin, batch details and recorded supply-chain history without connecting a wallet or creating an account.

> **Project status:** The frontend is deployed on Vercel, the Express API on Render, and the PostgreSQL data mirror on Neon. The smart contract is deployed on Ethereum Sepolia. Sepolia is a test network; this deployment is for development and demonstration, not production food certification.

## Contents

- [Features](#features)
- [Supply-chain workflow](#supply-chain-workflow)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Live deployment](#live-deployment)
- [Smart contract](#smart-contract)
- [Backend API](#backend-api)
- [Database and blockchain synchronization](#database-and-blockchain-synchronization)
- [Run locally](#run-locally)
- [Testing](#testing)
- [Deployment configuration](#deployment-configuration)
- [Security](#security)
- [Current scope and limitations](#current-scope-and-limitations)

---

## Features

### Stakeholder management

Role-based access control allows the administrator to register and revoke four stakeholder roles:

- **Beekeeper** — registers honey batches.
- **Processor** — records processing operations.
- **Distributor** — records shipments.
- **Retailer** — confirms reception.

Stakeholders connect through MetaMask and use role-specific workspaces.

### Honey batch registration

Beekeepers register a batch with its honey type, hive identifier, harvest date, quantity and origin region. The smart contract assigns the batch a unique numeric ID.

### Connected supply-chain handoffs

Each role sees batches eligible for its stage. Processors see harvested batches, distributors see processed batches, and retailers see shipped batches. Selecting a batch fills the relevant action form, avoiding manual re-entry of batch IDs.

### On-chain traceability

Each lifecycle operation records the stage, actor wallet address, blockchain timestamp, location and operational notes. The contract enforces role permissions and the required order of operations.

### Public QR verification

Each batch has a QR code linking to its public verification page. Consumers can inspect batch details and its chronological event history without MetaMask or a HoneyTrace account.

### Searchable data mirror

The backend indexes confirmed contract events into Neon PostgreSQL and exposes read-only API endpoints for the frontend. The contract remains authoritative; PostgreSQL provides persistent, searchable application data.

---

## Supply-chain workflow

The lifecycle is sequential. A batch must complete each stage before the next stakeholder can act.

```text
  BEEKEEPER                 PROCESSOR                DISTRIBUTOR                 RETAILER
      |                         |                         |                         |
      |  Create batch           |                         |                         |
      v                         |                         |                         |
  HARVESTED ------------------->|                         |                         |
                                |  Record processing      |                         |
                                v                         |                         |
                            PROCESSED ------------------->|                         |
                                                          |  Record shipment        |
                                                          v                         |
                                                       SHIPPED -------------------->| 
                                                                                    | Confirm reception
                                                                                    v
                                                                                RECEIVED
                                                                                    |
                                                                                    v
                                                                         CONSUMER SCANS QR
                                                                                    |
                                                                                    v
                                                                         PUBLIC BATCH HISTORY
```

| Stakeholder | Main action | Resulting status |
|---|---|---|
| Beekeeper | Create a honey batch | `HARVESTED` |
| Processor | Record processing | `PROCESSED` |
| Distributor | Record shipment | `SHIPPED` |
| Retailer | Confirm reception | `RECEIVED` |
| Consumer | Scan the batch QR code | Read-only verification |

**Batch ID and Hive ID are different.** The batch ID is generated by the contract. The hive ID is entered by the beekeeper and identifies the hive; one hive can be associated with multiple batches over time.

---

## Architecture

The application has four main parts: the React frontend, the HoneyTrace smart contract, the Express backend and the Neon PostgreSQL database.

```text
                         +-----------------------------+
                         |      REACT FRONTEND         |
                         |           Vercel            |
                         +--------------+--------------+
                                        |
                    +-------------------+-------------------+
                    |                                       |
             Wallet transactions                       Read requests
                    |                                       |
                    v                                       v
             +-------------+                       +--------------------+
             |  MetaMask   |                       |  EXPRESS API       |
             |  Wallet     |                       |  Render            |
             +------+------+                       +---------+----------+
                    |                                         |
             Signed transactions                       Indexed data queries
                    |                                         |
                    v                                         v
          +----------------------+                  +--------------------+
          | HONEYTRACE CONTRACT  | --Confirmed----> | NEON POSTGRESQL    |
          | Ethereum Sepolia     |     events        | Persistent mirror  |
          +----------------------+                  +--------------------+
                    ^
                    |
             Consumer QR page ------Read-only API requests------> Express API
```

### Source of truth

The smart contract is authoritative for stakeholder permissions, batch state, lifecycle transactions and traceability events. PostgreSQL is a persistent, searchable mirror of confirmed blockchain data. A database record does not grant a contract role or replace an on-chain transaction.

---

## Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Smart contracts | Solidity, OpenZeppelin | Roles, batches, lifecycle enforcement and events |
| Development and deployment | Hardhat 3, Ignition | Compilation, tests, local chain and Sepolia deployment |
| Wallet | MetaMask | Wallet connection and transaction signing |
| Frontend | React, TypeScript, Vite, ethers.js | Stakeholder workspaces and consumer verification |
| QR codes | `qrcode.react`, `html5-qrcode` | QR generation and camera scanning |
| Backend | Node.js, Express, ethers.js | REST API and blockchain synchronization |
| Database | Neon PostgreSQL | Persistent indexed data mirror |
| Frontend hosting | Vercel | Public React application |
| Backend hosting | Render | Express API and synchronizer |
| Blockchain | Ethereum Sepolia | Decentralized transactions and event records |

---

## Live deployment

| Component | Public resource |
|---|---|
| HoneyTrace frontend | [Open application](https://honey-trace-dun.vercel.app/) |
| Backend health | [API health check](https://honeytrace-api.onrender.com/health) |
| Backend API | [Render service](https://honeytrace-api.onrender.com) |
| Smart contract | [View on Sepolia Etherscan](https://sepolia.etherscan.io/address/0x6484B57bb58877aeBbe02906FbCAb27BCadd9d94) |
| Deployment transaction | [View transaction](https://sepolia.etherscan.io/tx/0xf9bbfb297200eb446d49b1684c049297a1de97911ffea6dc789022cf43c5f9ac) |

### Blockchain deployment details

| Parameter | Value |
|---|---|
| Network | Ethereum Sepolia |
| Chain ID | `11155111` |
| Contract address | `0x6484B57bb58877aeBbe02906FbCAb27BCadd9d94` |
| Deployment block | `12255892` |
| Initial administrator | `0xe5d53dba9c62cb42233308606dae302bbd745be1` |

Consumer verification URLs use this format:

```text
https://honey-trace-dun.vercel.app/verify/<numeric-batch-id>
```

Replace `<numeric-batch-id>` with the actual on-chain batch ID. QR generation uses the canonical production URL configured through `VITE_PUBLIC_APP_URL`.

---

## Smart contract

Main contract: `contracts/HoneyTrace.sol`.

Its responsibilities include:

- Assigning `DEFAULT_ADMIN_ROLE` to the deployer.
- Registering and revoking stakeholder roles.
- Enumerating stakeholder role members.
- Creating uniquely numbered honey batches.
- Enforcing the lifecycle: `HARVESTED → PROCESSED → SHIPPED → RECEIVED`.
- Recording chronological `TraceabilityEvent` entries.

The contract enforces authorization and lifecycle order. An unauthorized wallet cannot perform another stakeholder's operation, and a batch cannot skip the required preceding stage.

---

## Backend API

The production API is hosted at `https://honeytrace-api.onrender.com`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Backend, database and chain-sync health |
| `GET` | `/api/stakeholders` | Indexed stakeholder roles and active state |
| `GET` | `/api/batches` | Indexed batches for the configured chain and contract |
| `GET` | `/api/batches/:batchId` | Batch details and chronological traceability history |

### Example requests

```bash
curl https://honeytrace-api.onrender.com/health
curl https://honeytrace-api.onrender.com/api/stakeholders
curl https://honeytrace-api.onrender.com/api/batches
curl https://honeytrace-api.onrender.com/api/batches/1
```

The backend synchronizer starts from the configured deployment block, waits for the configured confirmation depth, stores synchronization progress in PostgreSQL, and uses chain, contract, transaction and log identifiers to prevent duplicate event records.

---

## Database and blockchain synchronization

The backend synchronizes confirmed events from Ethereum Sepolia into Neon PostgreSQL.

The synchronization process:

1. Starts from the configured contract deployment block.
2. Retrieves blockchain events in supported block ranges.
3. Waits for the configured confirmation depth.
4. Stores stakeholder, batch and traceability records.
5. Maintains synchronization progress in PostgreSQL.
6. Prevents duplicate records using chain, contract and event identifiers.
7. Detects and recovers from supported blockchain reorganizations.

The current Alchemy Free-tier configuration uses a `SYNC_RANGE_SIZE` of `10` because the provider's `eth_getLogs` range restriction was encountered during deployment testing. A different RPC plan may permit larger ranges.

---

## Run locally

### Prerequisites

- Node.js 24 or a compatible Node.js 24 release
- npm
- Git
- MetaMask browser extension

### 1. Clone the repository

```bash
git clone https://github.com/syrineallali2-pixel/HoneyTrace.git
cd HoneyTrace
```

### 2. Install dependencies

```bash
npm ci
npm --prefix frontend ci
npm --prefix backend ci
```

### 3. Configure environment files

Copy the example environment files.

**PowerShell:**

```powershell
Copy-Item frontend/.env.local.example frontend/.env.local
Copy-Item backend/.env.example backend/.env.local
```

Fill in the required local development values. Keep credentials in ignored `.env.local` files and never commit populated environment files.

### 4. Start the local blockchain

From the repository root:

```powershell
.\scripts\start-local.ps1
```

This helper starts a Hardhat node and deploys the local contract. The local Hardhat blockchain uses in-memory state. Restarting the node resets its local chain, stakeholder registrations and batches.

| Setting | Local value |
|---|---|
| Network | Hardhat Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency | ETH |

### 5. Start the frontend

In a separate terminal:

```powershell
cd frontend
npm run export:contract
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

### 6. Start the backend

In another terminal, from the repository root:

```powershell
npm --prefix backend start
```

The local backend normally listens on `http://localhost:3001`.

### 7. Configure MetaMask

For local development, configure MetaMask with:

| Setting | Value |
|---|---|
| Network name | Hardhat Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | ETH |

Use only local development accounts on Hardhat Local. Never use the publicly known default Hardhat development keys on a public network.

---

## Testing

### Hardhat tests

Run all Solidity and Mocha tests from the repository root:

```bash
npm test
```

Latest validated result during development: **37 passing** (3 Solidity and 34 Mocha tests).

### Frontend production build

```bash
npm --prefix frontend run build
```

### Backend database tests

```bash
npm --prefix backend run test:db
```

### Backend synchronizer tests

```bash
npm --prefix backend run test:sync
```

The synchronizer tests cover confirmation depth, reorganization recovery and confirmed batch status.

---

## Deployment configuration

### Sepolia smart contract

The current contract is deployed on Ethereum Sepolia. For a deliberate future deployment, store the Sepolia RPC URL and a dedicated Sepolia deployer key using the Hardhat production keystore:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

Deploy with:

```bash
npx hardhat ignition deploy ignition/modules/HoneyTrace.ts --network sepolia --build-profile production
```

Never use a Hardhat Local development key on Sepolia. Do not commit keystore files, private keys or RPC API keys. The backend does not need the deployer private key; it only reads the public chain and contract.

### Render backend

| Setting | Value |
|---|---|
| Root directory | `backend/` |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check | `/health` |

Configure these environment variables in Render:

| Variable | Production value / purpose |
|---|---|
| `CHAIN_RPC_URL` | Sepolia RPC URL (private) |
| `HONEYTRACE_ADDRESS` | Deployed Sepolia contract address |
| `EXPECTED_CHAIN_ID` | `11155111` |
| `SYNC_START_BLOCK` | `12255892` |
| `SYNC_CONFIRMATIONS` | `12` |
| `SYNC_RANGE_SIZE` | `10` for the tested Alchemy Free-tier limit |
| `SYNC_INTERVAL_MS` | `5000` |
| `DATABASE_URL` | Neon pooled PostgreSQL URL (private) |
| `DATABASE_URL_UNPOOLED` | Neon direct PostgreSQL URL for migrations (private) |

Render supplies `PORT` at runtime. Do not configure a deployer private key on Render.

### Vercel frontend

| Setting | Value |
|---|---|
| Root directory | `frontend/` |
| Framework | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |

Configure these public build-time variables in Vercel:

| Variable | Value |
|---|---|
| `VITE_CHAIN_ID` | `11155111` |
| `VITE_HONEYTRACE_ADDRESS` | `0x6484B57bb58877aeBbe02906FbCAb27BCadd9d94` |
| `VITE_NETWORK_NAME` | `Sepolia` |
| `VITE_PUBLIC_APP_URL` | `https://honey-trace-dun.vercel.app` |

The frontend uses `frontend/vercel.json` to route `/api/*` requests to the Render backend before applying the React SPA fallback.

`VITE_` variables are exposed to browser code. Use them only for public configuration, such as a chain ID, public contract address and public website URL. Never put database credentials, private keys or secret RPC API keys in frontend environment variables.

---

## Security

- Wallet addresses and blockchain events are public information.
- A wallet address is not a private key.
- Private keys and Secret Recovery Phrases must never be stored in PostgreSQL, frontend code, Git or public deployment variables.
- MetaMask signs stakeholder transactions.
- The backend does not custody stakeholder wallets.
- The smart contract remains authoritative for roles, batches and lifecycle operations.
- Database records are an indexed mirror and are traceable through their chain, contract, transaction and log identifiers.
- Keep `.env`, `.env.local`, `.env.production`, keystore files and provider credentials out of version control.

---

## Current scope and limitations

### Test network

HoneyTrace is deployed on Ethereum Sepolia. Test ETH has no real monetary value, and this project is not deployed on Ethereum Mainnet.

### Batch-level QR traceability

Currently, a QR code identifies a honey batch. Bottles belonging to the same batch share its traceability page. Unique per-bottle serial numbers and individual packaging records would be a future extension.

### Food quality certification

Blockchain traceability documents information submitted by authorized stakeholders. It does not independently certify the honey's quality, authenticity or regulatory compliance.

### Hosting

The Render free service may sleep when idle. The first request after inactivity can be delayed, and blockchain synchronization catches up when the service wakes.

### RPC limitations

The configured 10-block log range accommodates the Alchemy Free-tier restriction observed during testing. A different RPC plan may allow a larger synchronization range.

---

<p align="center">
  <strong>HoneyTrace</strong><br />
  From the apiary to the consumer.<br />
  Every handoff recorded. Every batch traceable.
</p>
