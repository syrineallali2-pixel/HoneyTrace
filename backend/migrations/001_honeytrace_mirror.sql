CREATE TABLE stakeholders (
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL CHECK (contract_address ~ '^0x[0-9a-f]{40}$'),
  wallet_address TEXT NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}$'),
  role_hash TEXT NOT NULL CHECK (role_hash ~ '^0x[0-9a-f]{64}$'),
  role_name TEXT NOT NULL CHECK (
    role_name IN (
      'DEFAULT_ADMIN_ROLE',
      'BEEKEEPER_ROLE',
      'PROCESSOR_ROLE',
      'DISTRIBUTOR_ROLE',
      'RETAILER_ROLE'
    )
  ),
  is_active BOOLEAN NOT NULL,
  granted_by TEXT CHECK (granted_by IS NULL OR granted_by ~ '^0x[0-9a-f]{40}$'),
  revoked_by TEXT CHECK (revoked_by IS NULL OR revoked_by ~ '^0x[0-9a-f]{40}$'),
  last_updated_block BIGINT NOT NULL CHECK (last_updated_block >= 0),
  last_updated_log_index INTEGER NOT NULL CHECK (last_updated_log_index >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chain_id, contract_address, wallet_address, role_hash)
);

CREATE INDEX stakeholders_active_role_idx
  ON stakeholders (chain_id, contract_address, role_name, is_active);

CREATE TABLE honey_batches (
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL CHECK (contract_address ~ '^0x[0-9a-f]{40}$'),
  batch_id NUMERIC(78, 0) NOT NULL CHECK (batch_id > 0),
  beekeeper_address TEXT NOT NULL CHECK (beekeeper_address ~ '^0x[0-9a-f]{40}$'),
  honey_type TEXT NOT NULL,
  hive_id TEXT NOT NULL,
  harvest_date BIGINT NOT NULL CHECK (harvest_date > 0),
  quantity_grams NUMERIC(78, 0) NOT NULL CHECK (quantity_grams > 0),
  origin_region TEXT NOT NULL,
  current_status SMALLINT NOT NULL CHECK (current_status BETWEEN 0 AND 3),
  sync_block_number BIGINT NOT NULL CHECK (sync_block_number >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chain_id, contract_address, batch_id)
);

CREATE INDEX honey_batches_beekeeper_idx
  ON honey_batches (chain_id, contract_address, beekeeper_address);

CREATE INDEX honey_batches_status_idx
  ON honey_batches (chain_id, contract_address, current_status, batch_id);

CREATE TABLE traceability_events (
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL CHECK (contract_address ~ '^0x[0-9a-f]{40}$'),
  batch_id NUMERIC(78, 0) NOT NULL CHECK (batch_id > 0),
  stage SMALLINT NOT NULL CHECK (stage BETWEEN 0 AND 3),
  actor_address TEXT NOT NULL CHECK (actor_address ~ '^0x[0-9a-f]{40}$'),
  event_timestamp BIGINT NOT NULL CHECK (event_timestamp > 0),
  location TEXT NOT NULL,
  notes TEXT NOT NULL,
  block_number BIGINT NOT NULL CHECK (block_number >= 0),
  transaction_hash TEXT NOT NULL CHECK (transaction_hash ~ '^0x[0-9a-f]{64}$'),
  log_index INTEGER NOT NULL CHECK (log_index >= 0),
  PRIMARY KEY (chain_id, contract_address, transaction_hash, log_index),
  FOREIGN KEY (chain_id, contract_address, batch_id)
    REFERENCES honey_batches (chain_id, contract_address, batch_id)
    ON DELETE CASCADE
);

CREATE INDEX traceability_events_batch_order_idx
  ON traceability_events (
    chain_id,
    contract_address,
    batch_id,
    block_number,
    log_index
  );

CREATE TABLE blockchain_sync_state (
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL CHECK (contract_address ~ '^0x[0-9a-f]{40}$'),
  last_synced_block BIGINT NOT NULL CHECK (last_synced_block >= -1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chain_id, contract_address)
);
