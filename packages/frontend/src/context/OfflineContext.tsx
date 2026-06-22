import React, { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { syncCatalog, startPeriodicSync, stopPeriodicSync, getLastSyncAt } from '../offline/catalog-cache';
import { syncPendingTransactions, getPendingCount } from '../offline/sync';
import { offlineDb } from '../offline/db';

interface OfflineContextType {
  /** Whether the browser currently has network connectivity */
  isOnline: boolean;
  /** Number of transactions waiting to be synced */
  pendingSyncCount: number;
  /** ISO timestamp of last successful catalog sync */
  lastSyncAt: string | null;
  /** Whether a sync operation is currently in progress */
  isSyncing: boolean;
  /** Whether offline mode is enabled for this tenant */
  offlineEnabled: boolean;
  /** Manually trigger a catalog + transaction sync */
  triggerSync: () => Promise<void>;
  /** Refresh the pending count from IndexedDB */
  refreshPendingCount: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

interface OfflineProviderProps {
  children: ReactNode;
}

export function OfflineProvider({ children }: OfflineProviderProps) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [offlineEnabled, setOfflineEnabled] = useState(false);
  const syncInProgress = useRef(false);

  // Refresh pending count from IndexedDB
  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getPendingCount();
      setPendingSyncCount(count);
    } catch {
      // IndexedDB may not be available
    }
  }, []);

  // Check tenant setting for offline_enabled
  const checkOfflineEnabled = useCallback(async () => {
    try {
      const setting = await offlineDb.tenantSettings.get('offline_enabled');
      setOfflineEnabled(setting?.value === true);
    } catch {
      setOfflineEnabled(false);
    }
  }, []);

  // Load last sync timestamp
  const loadLastSyncAt = useCallback(async () => {
    try {
      const ts = await getLastSyncAt();
      setLastSyncAt(ts);
    } catch {
      // Ignore
    }
  }, []);

  // Full sync: catalog + pending transactions
  const triggerSync = useCallback(async () => {
    if (syncInProgress.current || !navigator.onLine) return;
    syncInProgress.current = true;
    setIsSyncing(true);

    try {
      // Sync catalog first
      await syncCatalog();
      const ts = await getLastSyncAt();
      setLastSyncAt(ts);

      // Check offline_enabled after catalog sync (it updates tenantSettings)
      await checkOfflineEnabled();

      // Then sync pending transactions
      await syncPendingTransactions();
      await refreshPendingCount();
    } catch (err) {
      console.warn('[OfflineContext] Sync failed:', err);
    } finally {
      setIsSyncing(false);
      syncInProgress.current = false;
    }
  }, [checkOfflineEnabled, refreshPendingCount]);

  // Listen to online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Auto-sync when coming back online
      triggerSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSync]);

  // Initialize on mount
  useEffect(() => {
    loadLastSyncAt();
    refreshPendingCount();
    checkOfflineEnabled();
  }, [loadLastSyncAt, refreshPendingCount, checkOfflineEnabled]);

  // Start periodic catalog sync when online and offline mode is enabled
  useEffect(() => {
    if (!offlineEnabled) {
      stopPeriodicSync();
      return;
    }

    if (isOnline) {
      startPeriodicSync(15); // every 15 minutes
    } else {
      stopPeriodicSync();
    }

    return () => {
      stopPeriodicSync();
    };
  }, [isOnline, offlineEnabled]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingSyncCount,
        lastSyncAt,
        isSyncing,
        offlineEnabled,
        triggerSync,
        refreshPendingCount,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextType {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return context;
}

export default OfflineContext;
