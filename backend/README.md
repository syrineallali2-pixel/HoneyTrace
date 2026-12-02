# HoneyTrace backend

The Express API stores a read-only mirror of the HoneyTrace contract in Neon
PostgreSQL. MetaMask transactions and contract state remain authoritative; this
service never signs or submits blockchain transactions.

## Environment

Keep Neon variables in `backend/.env.local` (ignored by Git). The backend uses
the pooled `DATABASE_URL` for API queries and the direct
`DATABASE_URL_UNPOOLED` for schema migrations. `CHAIN_RPC_URL`,
`HONEYTRACE_ADDRESS`, and `EXPECTED_CHAIN_ID` point the indexer at the existing
Hardhat node and deployment. The checked-in `.env.example` contains local
defaults; `.env.production.example` lists the Sepolia settings required by
Render. Never set database URLs or deployment keys in frontend `VITE_*` values.

For Sepolia, set `EXPECTED_CHAIN_ID=11155111`, the Sepolia RPC URL, the deployed
contract address, and `SYNC_START_BLOCK` to that deployment's block. Use
`SYNC_CONFIRMATIONS=12` in production. The API does not need a deployer private
key. Keep `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in Render's backend
environment only.

## Run

From `backend/`:

```shell
npm install
npm run migrate
npm run test:db
npm start
```

The server applies versioned migrations, starts the API, and polls the existing
blockchain from its persisted cursor every five seconds. A failed RPC sync is
logged and retried on the next poll; it does not stop the API. Only blocks at
least `SYNC_CONFIRMATIONS` behind the RPC head are indexed. Each block range
and its cursor hash commit in one transaction. The indexer checks the saved
cursor against the canonical block hash, validates log block hashes, and
rebuilds only that chain/contract mirror from `SYNC_START_BLOCK` if it detects
a reorganization or an unverified legacy cursor. Unique transaction/log keys
prevent retries from duplicating traceability events. `npm run sync:once` is
available for an explicit one-shot sync, but is not required for ongoing
updates. If a hosted service sleeps, the persisted cursor lets it catch up when
it wakes; use an always-on Render instance for continuous indexing.

## Deployment configuration

- Render should use `backend/` as the root directory, `npm ci` as the build
  command, and `npm start` as the start command. `render.yaml` lists non-secret
  defaults and required environment variables; fill its `sync: false` entries
  in the Render dashboard.
- Vercel should use `frontend/` as the project root, `npm run build` as the
  build command, and `dist` as the output directory. `vercel.json` supports
  direct navigation and refreshes for client-side routes, including
  `/verify/:batchId`.
- The Vercel API rewrite is intentionally not present yet. Add it only after
  the actual Render service URL is known. Until then, production API requests
  need that rewrite to be added before the PostgreSQL-backed views can work.
- Use `frontend/.env.local.example` for local chain settings and
  `frontend/.env.production.example` for public Sepolia/Vercel settings.
  `VITE_PUBLIC_APP_URL` must be the canonical Vercel production URL so QR codes
  do not point to preview or localhost origins. `VITE_API_BASE_URL` is public
  configuration only and must never contain a database credential.

## Read-only API

- The Vite development and preview servers proxy `/api` to
  `http://localhost:3001`. A frontend deployment can set
  `VITE_API_BASE_URL` to its public API origin; this variable must never contain
  database credentials.
- `GET /health` checks PostgreSQL and reports the chain sync status.
- `GET /api/stakeholders` lists indexed role grants and revocations.
- `GET /api/batches` lists indexed batches.
- `GET /api/batches/:batchId` returns a batch and its chronological events.
- `GET /api/sync/status` reports the latest successful sync state.

The React app continues to read the contract directly for stakeholder
authentication and supply-chain writes. The Administrator directory, batch
list, batch history, and public verification page use this read-only API.
