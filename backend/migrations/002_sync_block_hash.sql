ALTER TABLE blockchain_sync_state
  ADD COLUMN last_synced_hash TEXT
  CHECK (
    last_synced_hash IS NULL OR last_synced_hash ~ '^0x[0-9a-f]{64}$'
  );
