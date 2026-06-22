import { offlineDb } from './db';

export interface SyncConflict {
  tempInvoiceNumber: string;
  conflictType: string;
  details: Record<string, unknown>;
}

export async function storeSyncConflicts(conflicts: SyncConflict[]): Promise<void> {
  // Store conflicts locally for notification
  for (const conflict of conflicts) {
    await offlineDb.syncMeta.put({
      key: `conflict_${conflict.tempInvoiceNumber}`,
      value: JSON.stringify(conflict),
    });
  }
}

export async function getLocalConflictCount(): Promise<number> {
  const all = await offlineDb.syncMeta
    .where('key')
    .startsWith('conflict_')
    .count();
  return all;
}

export async function clearLocalConflicts(): Promise<void> {
  const keys = await offlineDb.syncMeta
    .where('key')
    .startsWith('conflict_')
    .primaryKeys();
  await offlineDb.syncMeta.bulkDelete(keys);
}
