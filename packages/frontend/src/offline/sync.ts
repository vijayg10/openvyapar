import { offlineDb, type PendingTransaction } from './db';
import { api } from '../services/api';

/**
 * Generate a temporary invoice number for offline transactions.
 * Format: OFFLINE-{timestamp}-{random4chars}
 */
function generateTempInvoiceNumber(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `OFFLINE-${timestamp}-${random}`;
}

/**
 * Save a transaction locally in IndexedDB for later sync.
 * Returns the generated temporary invoice number.
 */
export async function saveOfflineTransaction(data: {
  branchId: string;
  saleDate: string;
  items: Array<{ productId: string; variantId: string | null; quantity: number; unitPrice: number }>;
  payments: Array<{ method: string; amount: number }>;
  customerId: string | null;
  discountType: string | null;
  discountValue: number | null;
  isInterState: boolean;
}): Promise<string> {
  const tempInvoiceNumber = generateTempInvoiceNumber();

  const transaction: PendingTransaction = {
    tempInvoiceNumber,
    branchId: data.branchId,
    saleDate: data.saleDate,
    items: data.items,
    payments: data.payments,
    customerId: data.customerId,
    discountType: data.discountType,
    discountValue: data.discountValue,
    isInterState: data.isInterState,
    syncStatus: 'pending',
    createdAt: new Date().toISOString(),
  };

  await offlineDb.pendingTransactions.add(transaction);
  return tempInvoiceNumber;
}

interface SyncTransactionsResponse {
  success: boolean;
  data: {
    synced: number;
    failed: number;
    results: Array<{
      tempInvoiceNumber: string;
      status: 'synced' | 'failed';
      invoiceNumber?: string;
      error?: string;
    }>;
  };
}

/**
 * Sync all pending offline transactions to the server.
 * Updates each transaction's syncStatus based on the server response.
 * Returns the count of successfully synced and failed transactions.
 */
export async function syncPendingTransactions(): Promise<{ synced: number; failed: number }> {
  const pending = await offlineDb.pendingTransactions
    .where('syncStatus')
    .anyOf(['pending', 'failed'])
    .toArray();

  if (pending.length === 0) {
    return { synced: 0, failed: 0 };
  }

  // Mark all as syncing
  const localIds = pending.map((tx) => tx.localId!).filter(Boolean);
  await offlineDb.pendingTransactions
    .where('localId')
    .anyOf(localIds)
    .modify({ syncStatus: 'syncing' as const });

  try {
    const response = await api<SyncTransactionsResponse>('/api/sync/transactions', {
      method: 'POST',
      body: JSON.stringify({ transactions: pending }),
    });

    // Update statuses based on server response
    for (const result of response.data.results) {
      const tx = pending.find((t) => t.tempInvoiceNumber === result.tempInvoiceNumber);
      if (tx?.localId) {
        await offlineDb.pendingTransactions.update(tx.localId, {
          syncStatus: result.status,
        });
      }
    }

    return { synced: response.data.synced, failed: response.data.failed };
  } catch (err) {
    // On network failure, revert all back to pending
    await offlineDb.pendingTransactions
      .where('localId')
      .anyOf(localIds)
      .modify({ syncStatus: 'pending' as const });

    throw err;
  }
}

/**
 * Get the count of transactions that have not yet been synced.
 */
export async function getPendingCount(): Promise<number> {
  return offlineDb.pendingTransactions
    .where('syncStatus')
    .anyOf(['pending', 'failed'])
    .count();
}

/**
 * Get all pending transactions (for display/debugging).
 */
export async function getPendingTransactions(): Promise<PendingTransaction[]> {
  return offlineDb.pendingTransactions
    .where('syncStatus')
    .anyOf(['pending', 'failed'])
    .toArray();
}

/**
 * Remove synced transactions from IndexedDB to free space.
 */
export async function purgeSyncedTransactions(): Promise<number> {
  const synced = await offlineDb.pendingTransactions
    .where('syncStatus')
    .equals('synced')
    .toArray();

  const ids = synced.map((tx) => tx.localId!).filter(Boolean);
  await offlineDb.pendingTransactions.bulkDelete(ids);
  return ids.length;
}
