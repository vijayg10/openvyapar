import type { ColumnType, Generated } from 'kysely';

// ─── Helper types ───────────────────────────────────────────────────────────

/** Columns that are auto-generated on insert and read as their base type. */
type CreatedAt = ColumnType<Date, Date | undefined, never>;
type UpdatedAt = ColumnType<Date, Date | undefined, Date>;
type GeneratedUUID = Generated<string>;

// ─── 1. tenants ─────────────────────────────────────────────────────────────

export interface TenantTable {
  id: GeneratedUUID;
  business_name: string;
  address: string | null;
  gstin: string | null;
  state_code: string;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  settings: Generated<unknown>;
  subscription_status: Generated<string>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 2. admin_users ─────────────────────────────────────────────────────────

export interface AdminUserTable {
  id: GeneratedUUID;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  is_active: Generated<boolean>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 3. tenant_users ────────────────────────────────────────────────────────

export interface TenantUserTable {
  id: GeneratedUUID;
  tenant_id: string;
  name: string;
  phone: string;
  password_hash: string;
  role: string;
  is_active: Generated<boolean>;
  assigned_branch_id: string | null;
  language_preference: string | null;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 4. product_categories ──────────────────────────────────────────────────

export interface ProductCategoryTable {
  id: GeneratedUUID;
  tenant_id: string;
  name: string;
  parent_id: string | null;
  sort_order: Generated<number>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 5. products ────────────────────────────────────────────────────────────

export interface ProductTable {
  id: GeneratedUUID;
  tenant_id: string;
  category_id: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  hsn_sac_code: string | null;
  selling_price: string;
  cost_price: string | null;
  tax_rate: string | null;
  is_tax_inclusive: Generated<boolean>;
  description: string | null;
  is_active: Generated<boolean>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 6. product_variants ────────────────────────────────────────────────────

export interface ProductVariantTable {
  id: GeneratedUUID;
  product_id: string;
  tenant_id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  selling_price: string | null;
  cost_price: string | null;
  is_active: Generated<boolean>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 7. product_images ──────────────────────────────────────────────────────

export interface ProductImageTable {
  id: GeneratedUUID;
  product_id: string;
  tenant_id: string;
  url: string;
  thumbnail_url: string | null;
  storage_type: Generated<string>;
  storage_key: string | null;
  cdn_url: string | null;
  cdn_thumbnail_url: string | null;
  sort_order: Generated<number>;
  created_at: CreatedAt;
}

// ─── 8. inventory ───────────────────────────────────────────────────────────

export interface InventoryTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: Generated<number>;
  low_stock_threshold: Generated<number>;
  updated_at: UpdatedAt;
}

// ─── 9. inventory_adjustments ───────────────────────────────────────────────

export interface InventoryAdjustmentTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  inventory_id: string;
  adjusted_by: string;
  previous_quantity: number;
  new_quantity: number;
  reason: string;
  created_at: CreatedAt;
}

// ─── 10. customers ──────────────────────────────────────────────────────────

export interface CustomerTable {
  id: GeneratedUUID;
  tenant_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  notes: string | null;
  credit_balance: Generated<string>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 11. tax_configs ────────────────────────────────────────────────────────

export interface TaxConfigTable {
  id: GeneratedUUID;
  tenant_id: string;
  hsn_sac_code: string;
  description: string | null;
  cgst_rate: string;
  sgst_rate: string;
  igst_rate: string;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 12. shifts ─────────────────────────────────────────────────────────────

export interface ShiftTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  cashier_id: string;
  opened_at: Date;
  closed_at: Date | null;
  opening_cash: string;
  closing_cash: string | null;
  expected_cash: string | null;
  cash_discrepancy: string | null;
  status: Generated<string>;
  notes: string | null;
}

// ─── 13. sales ──────────────────────────────────────────────────────────────

export interface SaleTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  customer_id: string | null;
  cashier_id: string;
  shift_id: string | null;
  invoice_number: string | null;
  sale_date: Generated<Date>;
  subtotal: string;
  discount_amount: Generated<string>;
  discount_type: string | null;
  discount_value: string | null;
  tax_amount: Generated<string>;
  total: string;
  status: Generated<string>;
  is_inter_state: Generated<boolean>;
  notes: string | null;
  created_at: CreatedAt;
}

// ─── 14. sale_items ─────────────────────────────────────────────────────────

export interface SaleItemTable {
  id: GeneratedUUID;
  sale_id: string;
  tenant_id: string;
  product_id: string;
  variant_id: string | null;
  product_name: string;
  hsn_sac_code: string | null;
  quantity: number;
  unit_price: string;
  discount_amount: Generated<string>;
  cgst_rate: string | null;
  sgst_rate: string | null;
  igst_rate: string | null;
  cgst_amount: string | null;
  sgst_amount: string | null;
  igst_amount: string | null;
  line_total: string;
  created_at: CreatedAt;
}

// ─── 15. payments ───────────────────────────────────────────────────────────

export interface PaymentTable {
  id: GeneratedUUID;
  sale_id: string;
  tenant_id: string;
  method: string;
  amount: string;
  reference_number: string | null;
  change_given: Generated<string>;
  verification_status: string | null;
  gateway_payment_id: string | null;
  created_at: CreatedAt;
}

// ─── 16. invoices ───────────────────────────────────────────────────────────

export interface InvoiceTable {
  id: GeneratedUUID;
  sale_id: string;
  tenant_id: string;
  branch_id: string;
  branch_code: string;
  invoice_number: string;
  financial_year: string;
  sequence_number: number;
  seller_gstin: string | null;
  seller_address: string | null;
  seller_state_code: string | null;
  buyer_name: string | null;
  buyer_phone: string | null;
  buyer_gstin: string | null;
  pdf_path: string | null;
  thermal_data: unknown | null;
  created_at: CreatedAt;
}

// ─── 17. refunds ────────────────────────────────────────────────────────────

export interface RefundTable {
  id: GeneratedUUID;
  tenant_id: string;
  original_sale_id: string;
  new_sale_id: string | null;
  processed_by: string;
  approved_by: string | null;
  refund_amount: string;
  refund_method: string;
  reason: string | null;
  status: Generated<string>;
  created_at: CreatedAt;
}

// ─── 18. refund_items ───────────────────────────────────────────────────────

export interface RefundItemTable {
  id: GeneratedUUID;
  refund_id: string;
  sale_item_id: string;
  quantity: number;
  refund_amount: string;
}

// ─── 19. tenant_events ──────────────────────────────────────────────────────

export interface TenantEventTable {
  id: GeneratedUUID;
  tenant_id: string;
  actor_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: unknown | null;
  created_at: CreatedAt;
}

// ─── 20. admin_events ───────────────────────────────────────────────────────

export interface AdminEventTable {
  id: GeneratedUUID;
  actor_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: unknown | null;
  created_at: CreatedAt;
}

// ─── 21. held_sales ─────────────────────────────────────────────────────────

export interface HeldSaleTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  cashier_id: string;
  cart_data: unknown;
  customer_id: string | null;
  notes: string | null;
  created_at: CreatedAt;
}

// ─── 22. branches ───────────────────────────────────────────────────────────

export interface BranchTable {
  id: GeneratedUUID;
  tenant_id: string;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  state_code: string | null;
  manager_id: string | null;
  is_active: Generated<boolean>;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

// ─── 23. stock_transfers ────────────────────────────────────────────────────

export interface StockTransferTable {
  id: GeneratedUUID;
  tenant_id: string;
  from_branch_id: string;
  to_branch_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  transferred_by: string;
  reason: string | null;
  notes: string | null;
  created_at: CreatedAt;
}

// ─── 24. sync_conflicts ────────────────────────────────────────────────────

export interface SyncConflictTable {
  id: GeneratedUUID;
  tenant_id: string;
  branch_id: string;
  conflict_type: string;
  offline_invoice_number: string;
  synced_sale_id: string | null;
  transaction_data: unknown;
  details: unknown | null;
  resolution_status: Generated<string>;
  resolved_by: string | null;
  resolved_at: Date | null;
  created_at: CreatedAt;
}

// ─── Database interface ─────────────────────────────────────────────────────

export interface Database {
  tenants: TenantTable;
  admin_users: AdminUserTable;
  tenant_users: TenantUserTable;
  product_categories: ProductCategoryTable;
  products: ProductTable;
  product_variants: ProductVariantTable;
  product_images: ProductImageTable;
  inventory: InventoryTable;
  inventory_adjustments: InventoryAdjustmentTable;
  customers: CustomerTable;
  tax_configs: TaxConfigTable;
  shifts: ShiftTable;
  sales: SaleTable;
  sale_items: SaleItemTable;
  payments: PaymentTable;
  invoices: InvoiceTable;
  refunds: RefundTable;
  refund_items: RefundItemTable;
  tenant_events: TenantEventTable;
  admin_events: AdminEventTable;
  held_sales: HeldSaleTable;
  branches: BranchTable;
  stock_transfers: StockTransferTable;
  sync_conflicts: SyncConflictTable;
}
