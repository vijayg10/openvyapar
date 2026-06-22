import { offlineDb, type CachedProduct, type CachedVariant, type CachedTaxConfig, type TenantSetting } from './db';
import { api } from '../services/api';

interface CatalogSyncResponse {
  success: boolean;
  data: {
    products: CachedProduct[];
    variants: CachedVariant[];
    taxConfigs: CachedTaxConfig[];
    tenantSettings: Array<{ key: string; value: unknown }>;
  };
}

/**
 * Fetch the full product catalog from the server and store it in IndexedDB.
 * Updates syncMeta.lastSyncAt on success.
 */
export async function syncCatalog(): Promise<void> {
  const response = await api<CatalogSyncResponse>('/api/sync/catalog');

  await offlineDb.transaction(
    'rw',
    [offlineDb.products, offlineDb.productVariants, offlineDb.taxConfigs, offlineDb.tenantSettings, offlineDb.syncMeta],
    async () => {
      // Clear existing cached data and replace with fresh catalog
      await offlineDb.products.clear();
      await offlineDb.productVariants.clear();
      await offlineDb.taxConfigs.clear();
      await offlineDb.tenantSettings.clear();

      if (response.data.products.length > 0) {
        await offlineDb.products.bulkPut(response.data.products);
      }
      if (response.data.variants.length > 0) {
        await offlineDb.productVariants.bulkPut(response.data.variants);
      }
      if (response.data.taxConfigs.length > 0) {
        await offlineDb.taxConfigs.bulkPut(response.data.taxConfigs);
      }
      if (response.data.tenantSettings.length > 0) {
        const settings: TenantSetting[] = response.data.tenantSettings.map((s) => ({
          key: s.key,
          value: s.value,
        }));
        await offlineDb.tenantSettings.bulkPut(settings);
      }

      await offlineDb.syncMeta.put({
        key: 'lastSyncAt',
        value: new Date().toISOString(),
      });
    },
  );
}

let periodicSyncTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Start a periodic catalog sync at the given interval.
 * Clears any previously running periodic sync.
 */
export function startPeriodicSync(intervalMinutes: number = 15): void {
  stopPeriodicSync();

  // Run an initial sync immediately
  syncCatalog().catch((err) => {
    console.warn('[catalog-cache] Initial sync failed:', err);
  });

  periodicSyncTimer = setInterval(() => {
    syncCatalog().catch((err) => {
      console.warn('[catalog-cache] Periodic sync failed:', err);
    });
  }, intervalMinutes * 60 * 1000);
}

/**
 * Stop the periodic catalog sync.
 */
export function stopPeriodicSync(): void {
  if (periodicSyncTimer !== null) {
    clearInterval(periodicSyncTimer);
    periodicSyncTimer = null;
  }
}

/**
 * Get the last successful catalog sync timestamp from IndexedDB.
 */
export async function getLastSyncAt(): Promise<string | null> {
  const meta = await offlineDb.syncMeta.get('lastSyncAt');
  return meta?.value ?? null;
}
