import Dexie, { type Table } from 'dexie';

export interface CachedProduct {
  id: string;
  barcode: string | null;
  sku: string | null;
  name: string;
  categoryId: string | null;
  sellingPrice: number;
  costPrice: number | null;
  taxRate: number;
  isTaxInclusive: boolean;
  hsnSacCode: string | null;
  isActive: boolean;
}

export interface CachedVariant {
  id: string;
  productId: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  sellingPrice: number | null;
}

export interface CachedTaxConfig {
  id: string;
  hsnSacCode: string;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
}

export interface TenantSetting {
  key: string;
  value: unknown;
}

export interface PendingTransaction {
  localId?: number;
  tempInvoiceNumber: string;
  branchId: string;
  saleDate: string;
  items: Array<{ productId: string; variantId: string | null; quantity: number; unitPrice: number }>;
  payments: Array<{ method: string; amount: number }>;
  customerId: string | null;
  discountType: string | null;
  discountValue: number | null;
  isInterState: boolean;
  syncStatus: 'pending' | 'syncing' | 'synced' | 'failed';
  createdAt: string;
}

export interface SyncMeta {
  key: string;
  value: string;
}

class OpenVyaparDB extends Dexie {
  products!: Table<CachedProduct>;
  productVariants!: Table<CachedVariant>;
  taxConfigs!: Table<CachedTaxConfig>;
  tenantSettings!: Table<TenantSetting>;
  pendingTransactions!: Table<PendingTransaction, number>;
  syncMeta!: Table<SyncMeta>;

  constructor() {
    super('openvyapar');
    this.version(1).stores({
      products: 'id, barcode, sku, name, categoryId',
      productVariants: 'id, productId',
      taxConfigs: 'id, hsnSacCode',
      tenantSettings: 'key',
      pendingTransactions: '++localId, tempInvoiceNumber, createdAt, syncStatus',
      syncMeta: 'key',
    });
  }
}

export const offlineDb = new OpenVyaparDB();
