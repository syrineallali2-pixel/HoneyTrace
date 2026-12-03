
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");

const artifactPath = path.join(
  projectRoot,
  "artifacts",
  "contracts",
  "HoneyTrace.sol",
  "HoneyTrace.json"
);

const frontendBlockchain = path.join(
  projectRoot,
  "frontend",
  "src",
  "blockchain"
);

if (!fs.existsSync(artifactPath)) {
  throw new Error("HoneyTrace artifact not found. Run npx hardhat build first.");
}

const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

fs.mkdirSync(frontendBlockchain, { recursive: true });

// Export contract ABI
const abiContent = `
import type { InterfaceAbi } from "ethers";

export const HONEYTRACE_ABI =
${JSON.stringify(artifact.abi, null, 2)} as InterfaceAbi;
`;

fs.writeFileSync(
  path.join(frontendBlockchain, "abi.ts"),
  abiContent.trimStart(),
  "utf8"
);

console.log("HoneyTrace ABI exported successfully. Network config was left unchanged.");
console.log("ABI:", path.join(frontendBlockchain, "abi.ts"));
