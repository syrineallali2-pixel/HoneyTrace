export type BatchStatus = 0 | 1 | 2 | 3;

export interface HoneyBatch {
  id: bigint;
  beekeeper: string;
  honeyType: string;
  hiveId: string;
  harvestDate: bigint;
  quantityGrams: bigint;
  originRegion: string;
  status: BatchStatus;
}
