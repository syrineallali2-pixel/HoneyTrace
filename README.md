# Sample Hardhat 3 Project (`mocha` and `ethers`)

This project showcases a Hardhat 3 project using `mocha` for tests and the `ethers` library for Ethereum interactions.

To learn more about Hardhat 3, please visit the [Getting Started guide](https://hardhat.org/docs/getting-started#getting-started-with-hardhat-3). To share your feedback, join our [Hardhat 3](https://hardhat.org/hardhat3-telegram-group) Telegram group or [open an issue](https://github.com/NomicFoundation/hardhat/issues/new) in our GitHub issue tracker.

## Project Overview

This example project includes:

- A simple Hardhat configuration file.
- Foundry-compatible Solidity unit tests.
- TypeScript integration tests using `mocha` and ethers.js
- Examples demonstrating how to connect to different types of networks, including locally simulating OP mainnet.

## Usage

### Running Tests

To run all the tests in the project, execute the following command:

```shell
npx hardhat test
```

You can also selectively run the Solidity or `mocha` tests:

```shell
npx hardhat test solidity
npx hardhat test mocha
```

### Make a deployment to Sepolia

This project includes an example Ignition module to deploy the contract. You can deploy this module to a locally simulated chain or to Sepolia.

To run the deployment to a local chain:

```shell
npx hardhat ignition deploy ignition/modules/Counter.ts
```

To run the deployment to Sepolia, you need an account with funds to send the transaction. The provided Hardhat configuration includes a Configuration Variable called `SEPOLIA_PRIVATE_KEY`, which you can use to set the private key of the account you want to use.

You can set the `SEPOLIA_PRIVATE_KEY` variable using the `hardhat-keystore` plugin or by setting it as an environment variable.

To set the `SEPOLIA_PRIVATE_KEY` config variable using `hardhat-keystore`:

```shell
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

After setting the variable, you can run the deployment with the Sepolia network:

```shell
npx hardhat ignition deploy --network sepolia ignition/modules/Counter.ts
```

## HoneyTrace Sepolia preparation

Hardhat Local remains available at `http://127.0.0.1:8545` (chain ID
`31337`). The frontend selects its target at build time with
`VITE_CHAIN_ID`, `VITE_HONEYTRACE_ADDRESS`, and `VITE_NETWORK_NAME`; see
`frontend/.env.local.example` and `frontend/.env.production.example`. The
contract exporter updates only the ABI and will not overwrite these settings.

To deploy HoneyTrace to Sepolia after review and approval, set the Sepolia RPC
URL and a dedicated Sepolia deployer key in the Hardhat keystore, then run:

```shell
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy ignition/modules/HoneyTrace.ts --network sepolia --build-profile production
```

Never use a Hardhat Local development key on Sepolia. The deployment address,
deployment block, and newly deployed administrator account must be recorded
for the frontend and backend configuration. The backend requires no deployer
key; its Sepolia and database settings are listed in
`backend/.env.production.example`.

Render should use `backend/` as its root, `npm ci` to build, and `npm start` to
run. Vercel should use `frontend/` as its root, `npm run build`, and `dist` as
the output directory. `frontend/vercel.json` enables client-route refreshes.
The production `/api/*` rewrite is intentionally not configured until the
actual Render service URL is available.
