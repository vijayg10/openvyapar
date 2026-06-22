# Data Model — Phase 2 Enhancements

**Database:** PostgreSQL 16
**Query Builder:** Kysely
**Migrations:** Knex
**Scope:** 3 new tables, 7 modified tables, updated constraints and indexes

---

## ER Diagram (Phase 2 Additions)

```mermaid
erDiagram
    tenants ||--o{ branches : "has"

    branches {
        uuid id PK
        uuid tenant_id FK
        varchar code
        varchar name
        text address
        uuid manager_id FK
        boolean is_active
    }

    branches ||--o{ sales : "records"
    branches ||--o{ shifts : "tracks"
    branches ||--o{ inventory : "manages"
    branches ||--o{ held_sales : "parks"

    stock_transfers {
        uuid id PK
        uuid tenant_id FK
        uuid from_branch_id FK
        uuid to_branch_id FK
        uuid product_id FK
        uuid variant_id FK
        integer quantity
        uuid transferred_by FK
        text reason
    }

    branches ||--o{ stock_transfers : "sends"
    branches ||--o{ stock_transfers : "receives"
    products ||--o{ stock_transfers : "transferred"

    sync_conflicts {
        uuid id PK
        uuid tenant_id FK
        uuid branch_id FK
        varchar conflict_type
        jsonb transaction_data
        varchar resolution_status
        uuid resolved_by FK
    }

    branches ||--o{ sync_conflicts : "reports"

    payment_verifications {
        uuid id PK
        uuid tenant_id FK
        uuid sale_id FK
        varchar gateway_provider
        varchar gateway_order_id
        varchar gateway_payment_id
        varchar status
        numeric amount
    }

    sales ||--o{ payment_verifications : "verified by"

    tenant_users }o--|| branches : "assigned to"
    invoices }o--|| branches : "numbered per"
```

---

## New Tables

### 1. branches

Physical store locations belonging to a tenant.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Branch identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| code | varchar(20) | NOT NULL | Short code for invoicing (e.g., "BR01", "MAIN") |
| name | varchar(255) | NOT NULL | Display name (e.g., "Downtown Store") |
| address | text | nullable | Full branch address |
| phone | varchar(15) | nullable | Branch contact phone |
| email | varchar(255) | nullable | Branch contact email |
| state_code | varchar(2) | nullable | State code for GST (overrides tenant state_code if set) |
| manager_id | uuid | nullable, FK -> tenant_users(id) ON DELETE SET NULL | Assigned branch manager |
| is_active | boolean | NOT NULL, DEFAULT true | Whether branch is operational |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `(tenant_id, code)`
- INDEX on `(tenant_id, is_active)`

**Relationships:**
- N:1 with `tenants`
- N:1 with `tenant_users` (manager)
- 1:N with `sales`, `shifts`, `inventory`, `inventory_adjustments`, `held_sales`, `stock_transfers` (from/to), `sync_conflicts`

---

### 2. stock_transfers

Records of inter-branch inventory movements. Transfers are instant — inventory is moved immediately on creation.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Transfer identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| from_branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE RESTRICT | Source branch |
| to_branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE RESTRICT | Destination branch |
| product_id | uuid | NOT NULL, FK -> products(id) ON DELETE RESTRICT | Transferred product |
| variant_id | uuid | nullable, FK -> product_variants(id) ON DELETE RESTRICT | Transferred variant (NULL for base product) |
| quantity | integer | NOT NULL, CHECK > 0 | Units transferred |
| transferred_by | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | User who initiated the transfer |
| reason | text | nullable | Reason for transfer |
| notes | text | nullable | Additional notes |
| created_at | timestamptz | NOT NULL, DEFAULT now() | When the transfer occurred |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, from_branch_id, created_at DESC)`
- INDEX on `(tenant_id, to_branch_id, created_at DESC)`
- INDEX on `(tenant_id, product_id)`

**Constraints:**
- `from_branch_id != to_branch_id` enforced via CHECK constraint

**Relationships:**
- N:1 with `tenants`, `branches` (from/to), `products`, `product_variants`, `tenant_users`

---

### 3. sync_conflicts

Records of conflicts discovered when offline transactions sync to the server.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Conflict identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE CASCADE | Branch where the offline sale occurred |
| conflict_type | varchar(50) | NOT NULL, CHECK IN ('stock_negative', 'product_deleted', 'price_changed', 'product_deactivated') | Type of conflict |
| offline_invoice_number | varchar(50) | NOT NULL | Temporary offline invoice number (OFFLINE-xxx) |
| synced_sale_id | uuid | nullable, FK -> sales(id) ON DELETE SET NULL | The sale created from the offline transaction |
| transaction_data | jsonb | NOT NULL | Full offline transaction payload for audit |
| details | jsonb | nullable | Conflict-specific details (e.g., expected vs actual stock) |
| resolution_status | varchar(20) | NOT NULL, DEFAULT 'pending', CHECK IN ('pending', 'resolved', 'dismissed') | Current resolution state |
| resolved_by | uuid | nullable, FK -> tenant_users(id) ON DELETE SET NULL | Manager who resolved the conflict |
| resolved_at | timestamptz | nullable | When the conflict was resolved |
| created_at | timestamptz | NOT NULL, DEFAULT now() | When the conflict was detected |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, branch_id, resolution_status)`
- INDEX on `(tenant_id, created_at DESC)`

**Relationships:**
- N:1 with `tenants`, `branches`, `sales`, `tenant_users`

---

## Modified Tables

### 4. tenant_users — Add `assigned_branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| assigned_branch_id | uuid | nullable, FK -> branches(id) ON DELETE SET NULL | Branch this user is assigned to. NULL for owners (cross-branch access). |

| language_preference | varchar(5) | nullable, CHECK IN ('en','hi','ta','te','kn','mr','bn','gu') | User's preferred UI language. Overrides tenant default. NULL = use tenant default. |

**Rules:**
- Owners: `assigned_branch_id` is always NULL (cross-branch access)
- Managers and Cashiers: must have a non-NULL `assigned_branch_id`
- Enforced at application layer during user creation/update
- `language_preference` is optional — when NULL, the tenant's `default_language` setting is used

**Updated Indexes:**
- INDEX on `(tenant_id, assigned_branch_id)`

---

### 5. inventory — Add `branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE CASCADE | Branch where stock is held |

**Updated Constraints:**
- Drop: `UNIQUE(tenant_id, product_id) WHERE variant_id IS NULL`
- Drop: `UNIQUE(tenant_id, product_id, variant_id) WHERE variant_id IS NOT NULL`
- Add: `UNIQUE(tenant_id, branch_id, product_id) WHERE variant_id IS NULL`
- Add: `UNIQUE(tenant_id, branch_id, product_id, variant_id) WHERE variant_id IS NOT NULL`

**Updated Indexes:**
- INDEX on `(tenant_id, branch_id, product_id)`

---

### 6. sales — Add `branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE RESTRICT | Branch where the sale occurred |

**Updated Indexes:**
- INDEX on `(tenant_id, branch_id, sale_date DESC)`

---

### 7. shifts — Add `branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE RESTRICT | Branch for this shift |

**Updated Constraints:**
- Drop: `UNIQUE(tenant_id, cashier_id) WHERE status = 'open'`
- Add: `UNIQUE(tenant_id, branch_id, cashier_id) WHERE status = 'open'`

---

### 8. inventory_adjustments — Add `branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE CASCADE | Branch where adjustment occurred |

**Updated Indexes:**
- INDEX on `(tenant_id, branch_id, created_at DESC)`

---

### 9. held_sales — Add `branch_id`

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE CASCADE | Branch where cart is parked |

**Updated Indexes:**
- INDEX on `(tenant_id, branch_id, cashier_id)`

---

### 10. invoices — Add `branch_id`, update numbering

| New Field | Type | Constraints | Description |
|---|---|---|---|
| branch_id | uuid | NOT NULL, FK -> branches(id) ON DELETE RESTRICT | Branch for invoice numbering |
| branch_code | varchar(20) | NOT NULL | Snapshot of branch code at invoice time |

**Updated Constraints:**
- Drop: `UNIQUE(tenant_id, financial_year, sequence_number)`
- Add: `UNIQUE(tenant_id, branch_id, financial_year, sequence_number)`

**Invoice Number Format Change:**
- Phase 1: `STORE/2026-27/0042`
- Phase 2: `BR01/2026-27/0042` (branch code replaces store prefix)

---

### 11. product_images — Add cloud storage fields

| New Field | Type | Constraints | Description |
|---|---|---|---|
| storage_type | varchar(20) | NOT NULL, DEFAULT 'local', CHECK IN ('local', 'cloud') | Where the image is stored |
| storage_key | varchar(500) | nullable | Object key in cloud storage (e.g., `tenants/uuid/products/uuid/image.jpg`) |
| cdn_url | varchar(500) | nullable | CDN URL for cloud-stored images |
| cdn_thumbnail_url | varchar(500) | nullable | CDN URL for cloud-stored thumbnail |

**Rules:**
- When `storage_type = 'local'`: `url` and `thumbnail_url` contain local paths (Phase 1 behavior)
- When `storage_type = 'cloud'`: `cdn_url` and `cdn_thumbnail_url` are the serving URLs
- Frontend reads `cdn_url ?? url` for display

---

### 12. payments — Add verification fields

| New Field | Type | Constraints | Description |
|---|---|---|---|
| verification_status | varchar(20) | nullable, CHECK IN ('pending', 'verified', 'failed', 'timeout', 'manual') | Auto-verification status |
| gateway_payment_id | varchar(100) | nullable | Payment gateway's transaction ID |

**Rules:**
- Phase 1 payments have `verification_status = NULL` (manual verification assumed)
- Phase 2 UPI/card payments start as `'pending'` and transition to `'verified'` on webhook confirmation
- Cash payments are always `NULL` (no gateway verification)

---

## New State Transitions

### Stock Transfer (simplified — instant transfer)

```
created (terminal)
```

Stock transfers have no lifecycle states — they are instant and immutable. The `stock_transfers` table is an append-only audit log. Source inventory is decremented and destination inventory is incremented in a single database transaction on creation.

### Sync Conflict

```
pending -> resolved
pending -> dismissed
```

| Status | Description |
|---|---|
| `pending` | Conflict detected during sync. Awaiting manager review. |
| `resolved` | Manager reviewed and took corrective action (e.g., manual inventory adjustment). |
| `dismissed` | Manager reviewed and accepted the discrepancy without action. |

### Payment Verification

```
pending -> verified
pending -> failed
pending -> timeout
pending -> manual
```

| Status | Description |
|---|---|
| `pending` | Payment initiated, QR displayed or card terminal activated, awaiting gateway callback. |
| `verified` | Gateway confirmed payment received. Sale auto-completed. |
| `failed` | Gateway reported payment failure (insufficient funds, declined). |
| `timeout` | No gateway response within configured timeout. Cashier prompted for action. |
| `manual` | Cashier manually verified payment (fallback when gateway unreachable). |

---

## Tenant Settings Additions

The `tenants.settings` JSONB field gains new keys:

| Key | Type | Default | Description |
|---|---|---|---|
| `offline_enabled` | boolean | false | Whether offline mode is enabled for this tenant. Disabled by default. |
| `offline_max_duration_hours` | integer | 48 | Maximum hours a terminal can operate offline before sales are blocked (only applies when offline_enabled=true) |
| `offline_max_discount_percent` | numeric | 10 | Maximum discount percentage allowed in offline mode |
| `offline_catalog_sync_interval_minutes` | integer | 15 | How often to sync product catalog when online |
| `payment_gateway_provider` | string | null | Active payment gateway ('razorpay', null for manual) |
| `payment_verification_timeout_seconds` | integer | 120 | Seconds to wait for auto-verification before prompting cashier |
| `image_storage_type` | string | 'local' | 'local' or 'cloud' — controls upload destination |
| `default_language` | string | 'en' | Tenant-wide UI language. One of: en, hi, ta, te, kn, mr, bn, gu |

---

## IndexedDB Schema (Browser — Dexie.js)

Not stored in PostgreSQL. Defined in `frontend/src/offline/db.ts`.

```typescript
const db = new Dexie('openvyapar');
db.version(1).stores({
  // Cached from server
  products: 'id, barcode, sku, name, categoryId',
  productVariants: 'id, productId',
  taxConfigs: 'id, hsnSacCode',
  tenantSettings: 'key',

  // Created offline, pending sync
  pendingTransactions: '++localId, tempInvoiceNumber, createdAt, syncStatus',

  // Sync metadata
  syncMeta: 'key'  // lastSyncAt, terminalId, etc.
});
```

---

## Migration Strategy

### Migration Order

1. **016_create_branches.sql** — Create `branches` table
2. **017_add_branch_id_to_tables.sql** — Add `branch_id` to: `shifts`, `sales`, `inventory`, `inventory_adjustments`, `held_sales`
3. **018_backfill_default_branch.sql** — For each tenant: create a default "Main" branch, backfill `branch_id` on all existing rows
4. **019_add_branch_constraints.sql** — Add NOT NULL constraints and updated unique indexes (after backfill)
5. **020_update_tenant_users.sql** — Add `assigned_branch_id` to `tenant_users`, set existing non-owner users to default branch
6. **021_update_invoices.sql** — Add `branch_id` and `branch_code` to `invoices`, update unique constraint
7. **022_create_stock_transfers.sql** — Create `stock_transfers` table
8. **023_create_sync_conflicts.sql** — Create `sync_conflicts` table
9. **024_update_product_images.sql** — Add cloud storage fields to `product_images`
10. **025_update_payments.sql** — Add verification fields to `payments`
11. **026_add_language_preference.sql** — Add `language_preference` column to `tenant_users`

### Backfill Logic (Migration 018)

```sql
-- Create default branch for each tenant
INSERT INTO branches (tenant_id, code, name, address, state_code, is_active)
SELECT id, 'MAIN', business_name || ' - Main', address, state_code, true
FROM tenants;

-- Backfill branch_id on existing records
UPDATE sales SET branch_id = b.id FROM branches b WHERE b.tenant_id = sales.tenant_id AND b.code = 'MAIN';
UPDATE shifts SET branch_id = b.id FROM branches b WHERE b.tenant_id = shifts.tenant_id AND b.code = 'MAIN';
UPDATE inventory SET branch_id = b.id FROM branches b WHERE b.tenant_id = inventory.tenant_id AND b.code = 'MAIN';
UPDATE inventory_adjustments SET branch_id = b.id FROM branches b WHERE b.tenant_id = inventory_adjustments.tenant_id AND b.code = 'MAIN';
UPDATE held_sales SET branch_id = b.id FROM branches b WHERE b.tenant_id = held_sales.tenant_id AND b.code = 'MAIN';
```

---

## Summary: Relationship Map (Phase 2 Additions)

| Relationship | Type | Notes |
|---|---|---|
| tenants -> branches | 1:N | Scoped by tenant |
| branches -> sales | 1:N | Sales scoped by branch |
| branches -> shifts | 1:N | Shifts scoped by branch |
| branches -> inventory | 1:N | Stock tracked per branch |
| branches -> inventory_adjustments | 1:N | Adjustments scoped by branch |
| branches -> held_sales | 1:N | Parked carts scoped by branch |
| branches -> stock_transfers | 1:N | As from_branch or to_branch |
| branches -> sync_conflicts | 1:N | Offline conflicts per branch |
| branches -> invoices | 1:N | Invoice sequences per branch |
| tenant_users -> branches | N:1 | Assigned branch (nullable for owners) |
| products -> stock_transfers | 1:N | Products transferred between branches |
| sales -> payment_verifications | 1:N | Auto-verification records (via payments table) |
