export const honeyTraceAbi = [
  "function DEFAULT_ADMIN_ROLE() view returns (bytes32)",
  "function BEEKEEPER_ROLE() view returns (bytes32)",
  "function PROCESSOR_ROLE() view returns (bytes32)",
  "function DISTRIBUTOR_ROLE() view returns (bytes32)",
  "function RETAILER_ROLE() view returns (bytes32)",
  "function getBatch(uint256 batchId) view returns (tuple(uint256 id, address beekeeper, string honeyType, string hiveId, uint256 harvestDate, uint256 quantityGrams, string originRegion, uint8 status, bool exists))",
  "event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender)",
  "event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender)",
  "event BatchCreated(uint256 indexed batchId, address indexed beekeeper, string honeyType, uint256 quantityGrams)",
  "event TraceabilityEventRecorded(uint256 indexed batchId, uint8 indexed stage, address indexed actor, uint256 timestamp, string location, string notes)",
];
