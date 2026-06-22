# Data Model — Phase 1 Core POS System

**Database:** PostgreSQL 16
**Query Builder:** Kysely
**Migrations:** Knex
**Multi-tenant:** All tables except `admin_users` and `admin_events` are scoped by `tenant_id`

---

## ER Diagram

```mermaid
erDiagram
    tenants {
        uuid id PK
        varchar business_name
        varchar gstin
        varchar state_code
        jsonb settings
        varchar subscription_status
    }

    admin_users {
        uuid id PK
        varchar email UK
        varchar role
    }

    admin_events {
        uuid id PK
        uuid actor_id FK
        varchar action
    }

    tenant_users {
        uuid id PK
        uuid tenant_id FK
        varchar phone
        varchar role
    }

    product_categories {
        uuid id PK
        uuid tenant_id FK
        uuid parent_id FK
        varchar name
        integer sort_order
    }

    products {
        uuid id PK
        uuid tenant_id FK
        uuid category_id FK
        varchar sku
        varchar barcode
        varchar hsn_sac_code
        numeric selling_price
        numeric tax_rate
        boolean is_tax_inclusive
    }

    product_variants {
        uuid id PK
        uuid product_id FK
        uuid tenant_id FK
        varchar name
        varchar sku
        numeric selling_price
    }

    product_images {
        uuid id PK
        uuid product_id FK
        uuid tenant_id FK
        varchar url
        integer sort_order
    }

    inventory {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK
        uuid variant_id FK
        integer quantity
        integer low_stock_threshold
    }

    inventory_adjustments {
        uuid id PK
        uuid tenant_id FK
        uuid inventory_id FK
        uuid adjusted_by FK
        integer previous_quantity
        integer new_quantity
        text reason
    }

    customers {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar phone
        varchar gstin
        numeric credit_balance
    }

    tax_configs {
        uuid id PK
        uuid tenant_id FK
        varchar hsn_sac_code
        numeric cgst_rate
        numeric sgst_rate
        numeric igst_rate
    }

    shifts {
        uuid id PK
        uuid tenant_id FK
        uuid cashier_id FK
        timestamptz opened_at
        timestamptz closed_at
        numeric opening_cash
        numeric closing_cash
        varchar status
    }

    sales {
        uuid id PK
        uuid tenant_id FK
        uuid customer_id FK
        uuid cashier_id FK
        uuid shift_id FK
        varchar invoice_number
        numeric total
        varchar status
        boolean is_inter_state
    }

    sale_items {
        uuid id PK
        uuid sale_id FK
        uuid tenant_id FK
        uuid product_id FK
        uuid variant_id FK
        varchar product_name
        integer quantity
        numeric unit_price
        numeric line_total
    }

    payments {
        uuid id PK
        uuid sale_id FK
        uuid tenant_id FK
        varchar method
        numeric amount
        varchar reference_number
    }

    invoices {
        uuid id PK
        uuid sale_id FK UK
        uuid tenant_id FK
        varchar invoice_number
        varchar financial_year
        integer sequence_number
        jsonb thermal_data
    }

    refunds {
        uuid id PK
        uuid tenant_id FK
        uuid original_sale_id FK
        uuid new_sale_id FK
        uuid processed_by FK
        uuid approved_by FK
        numeric refund_amount
        varchar refund_method
        varchar status
    }

    refund_items {
        uuid id PK
        uuid refund_id FK
        uuid sale_item_id FK
        integer quantity
        numeric refund_amount
    }

    held_sales {
        uuid id PK
        uuid tenant_id FK
        uuid cashier_id FK
        jsonb cart_data
        uuid customer_id FK
    }

    tenant_events {
        uuid id PK
        uuid tenant_id FK
        uuid actor_id FK
        varchar action
        varchar target_type
        uuid target_id
        jsonb details
    }

    tenants ||--o{ tenant_users : "has"
    tenants ||--o{ product_categories : "owns"
    tenants ||--o{ products : "owns"
    tenants ||--o{ customers : "has"
    tenants ||--o{ sales : "records"
    tenants ||--o{ shifts : "tracks"
    tenants ||--o{ inventory : "manages"
    tenants ||--o{ tax_configs : "configures"
    tenants ||--o{ held_sales : "parks"
    tenants ||--o{ tenant_events : "logs"

    admin_users ||--o{ admin_events : "generates"

    product_categories ||--o{ products : "classifies"
    product_categories ||--o{ product_categories : "parent of"

    products ||--o{ product_variants : "has"
    products ||--o{ product_images : "has"
    products ||--o{ inventory : "tracked in"
    products ||--o{ sale_items : "sold as"

    product_variants ||--o{ inventory : "tracked in"
    product_variants ||--o{ sale_items : "sold as"

    inventory ||--o{ inventory_adjustments : "adjusted by"
    tenant_users ||--o{ inventory_adjustments : "performs"

    customers ||--o{ sales : "makes"
    customers ||--o{ held_sales : "associated with"

    tenant_users ||--o{ sales : "processes"
    shifts ||--o{ sales : "contains"

    sales ||--o{ sale_items : "contains"
    sales ||--o{ payments : "settled by"
    sales ||--|| invoices : "generates"
    sales ||--o{ refunds : "reversed by"

    refunds ||--o{ refund_items : "itemizes"
    sale_items ||--o{ refund_items : "refunded in"

    tenant_users ||--o{ refunds : "processes"
    tenant_users ||--o{ shifts : "owns"
    tenant_users ||--o{ held_sales : "parks"
    tenant_users ||--o{ tenant_events : "triggers"
```

---

## Multi-Tenant Isolation Strategy

All Phase 1 tables (except `admin_users` and `admin_events`) carry a `tenant_id uuid NOT NULL` column referencing `tenants(id)`. The following rules enforce data isolation:

1. **Foreign key chain:** Every tenant-scoped table has a direct FK to `tenants(id)`. Child tables (e.g., `sale_items`, `payments`) also carry `tenant_id` redundantly to allow efficient tenant-filtered queries without joins through parent tables.

2. **Compound unique indexes:** Uniqueness constraints that would otherwise be global (e.g., SKU, barcode, phone, HSN/SAC code) are scoped as `UNIQUE(tenant_id, <column>)`.

3. **Application layer:** The API server resolves `tenant_id` from the authenticated session JWT and injects it into every query. No query against a tenant-scoped table may omit the `tenant_id` filter.

4. **Row-level isolation enforcement:** Kysely query helpers at the service layer always receive a typed `tenantId: string` parameter that is part of the `WHERE` clause. This is enforced by TypeScript types, not just convention.

5. **Admin tables are global:** `admin_users` and `admin_events` are accessed exclusively through a separate admin API path that requires an admin JWT with no tenant context.

6. **Index design:** Every tenant-scoped table has at minimum an index on `(tenant_id, ...)` for the most common access patterns, ensuring the planner always uses tenant-filtered index scans.

---

## State Transitions

### Sale Status

```
draft (optional) -> held -> completed
                         -> refunded
                         -> partially_refunded
completed -> refunded
completed -> partially_refunded
```

| Status | Description |
|---|---|
| `completed` | Default on creation. Payment recorded and inventory decremented. |
| `held` | Cart parked via held_sales. Sale row not written; held_sales row used instead. |
| `refunded` | Full refund processed. All sale_items returned. |
| `partially_refunded` | Subset of items or partial amount refunded. |

Transitions:
- `completed` -> `refunded`: triggered when a `Refund` record is created covering 100% of the sale total.
- `completed` -> `partially_refunded`: triggered when a `Refund` record covers less than 100%.
- There is no direct transition from `refunded` back to `completed`.
- `held` sales live in the `held_sales` table and do not create a `sales` row until recalled and completed.

### Shift Status

```
open -> closed
```

| Status | Description |
|---|---|
| `open` | Shift active. A cashier can only have one open shift at a time per tenant. |
| `closed` | Shift ended. `closing_cash`, `expected_cash`, and `cash_discrepancy` are recorded. |

Rules:
- A cashier must open a shift before processing sales (enforced at API layer).
- Closing calculates `expected_cash = opening_cash + sum(cash payments in shift) - sum(cash refunds in shift)`.
- `cash_discrepancy = closing_cash - expected_cash`.

### Refund Status

```
pending_approval -> completed
pending_approval -> rejected
completed (terminal)
rejected (terminal)
```

| Status | Description |
|---|---|
| `pending_approval` | Refund initiated by cashier, awaiting manager approval. |
| `completed` | Refund approved (or auto-approved below threshold) and funds/credit issued. |
| `rejected` | Manager rejected the refund request. |

Rules:
- Refunds below a configurable threshold in `tenants.settings` auto-complete without manager approval.
- Refunds at or above the threshold require a manager or owner to set `approved_by` and transition to `completed`.
- On completion, inventory is restocked and customer `credit_balance` is updated if `refund_method = 'credit_note'`.

---

## Entity Definitions

### 1. tenants

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Tenant identifier |
| business_name | varchar(255) | NOT NULL | Legal or trade name of the store |
| address | text | nullable | Full store address |
| gstin | varchar(15) | UNIQUE, nullable | GST Identification Number. Format: 2-digit state code + 10-char PAN + 1 entity type + 1 check digit. Validated at app layer. |
| state_code | varchar(2) | NOT NULL | Indian state code used for GST (e.g. "29" for Karnataka) |
| phone | varchar(15) | nullable | Contact phone number |
| email | varchar(255) | nullable | Contact email address |
| logo_url | varchar(500) | nullable | URL to uploaded store logo |
| settings | jsonb | NOT NULL, DEFAULT '{}' | Stores tax_mode (inclusive/exclusive), currency, locale, refund_approval_threshold, low_stock_alerts, etc. |
| subscription_status | varchar(20) | NOT NULL, DEFAULT 'trial', CHECK IN ('trial','active','suspended','cancelled') | Current subscription state |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `gstin` (partial: WHERE gstin IS NOT NULL)

**Relationships:**
- 1:N with `tenant_users`, `products`, `product_categories`, `customers`, `sales`, `shifts`, `inventory`, `tax_configs`, `held_sales`, `tenant_events`

---

### 2. admin_users

Not tenant-scoped. Used for OpenVyapar platform administrators.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Admin user identifier |
| name | varchar(255) | NOT NULL | Display name |
| email | varchar(255) | NOT NULL, UNIQUE | Login email |
| password_hash | varchar(255) | NOT NULL | bcrypt hash of password |
| role | varchar(20) | NOT NULL, CHECK IN ('admin','sales','support') | Access role |
| is_active | boolean | NOT NULL, DEFAULT true | Whether account is enabled |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `email`

**Relationships:**
- 1:N with `admin_events`

---

### 3. tenant_users

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | User identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| name | varchar(255) | NOT NULL | Display name |
| phone | varchar(15) | NOT NULL | Login credential (phone-based auth) |
| password_hash | varchar(255) | NOT NULL | bcrypt hash of PIN or password |
| role | varchar(20) | NOT NULL, CHECK IN ('owner','manager','cashier') | Access role within tenant |
| is_active | boolean | NOT NULL, DEFAULT true | Whether account is enabled |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `(tenant_id, phone)`
- INDEX on `tenant_id`

**Relationships:**
- N:1 with `tenants`
- 1:N with `sales` (as cashier), `shifts`, `refunds` (as processed_by / approved_by), `inventory_adjustments`, `held_sales`, `tenant_events`

---

### 4. product_categories

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Category identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| name | varchar(255) | NOT NULL | Category display name |
| parent_id | uuid | nullable, FK -> product_categories(id) ON DELETE SET NULL | Parent category for nesting |
| sort_order | integer | NOT NULL, DEFAULT 0 | Display order within siblings |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, parent_id)`

**Relationships:**
- N:1 with `tenants`
- Self-referencing: `parent_id` -> `product_categories(id)` (tree depth not enforced at DB level; app limits to 2 levels)
- 1:N with `products`

---

### 5. products

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Product identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| category_id | uuid | nullable, FK -> product_categories(id) ON DELETE SET NULL | Category assignment |
| name | varchar(255) | NOT NULL | Product display name |
| sku | varchar(100) | nullable | Stock Keeping Unit |
| barcode | varchar(100) | nullable | Barcode (EAN-13, UPC, custom) |
| hsn_sac_code | varchar(20) | nullable | HSN (goods) or SAC (services) code for GST |
| selling_price | numeric(12,2) | NOT NULL | Base selling price |
| cost_price | numeric(12,2) | nullable | Purchase/cost price for margin reporting |
| tax_rate | numeric(5,2) | nullable, CHECK IN (0, 5, 12, 18, 28) | GST slab percentage |
| is_tax_inclusive | boolean | NOT NULL, DEFAULT false | Whether selling_price already includes GST |
| description | text | nullable | Product description |
| is_active | boolean | NOT NULL, DEFAULT true | Soft-delete / visibility flag |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `(tenant_id, sku)` WHERE sku IS NOT NULL
- UNIQUE on `(tenant_id, barcode)` WHERE barcode IS NOT NULL
- INDEX on `(tenant_id, name)` — supports text search / LIKE prefix
- INDEX on `(tenant_id, barcode)` — supports barcode scanner lookup
- INDEX on `(tenant_id, is_active)`

**Relationships:**
- N:1 with `tenants`, `product_categories`
- 1:N with `product_variants`, `product_images`, `inventory`, `sale_items`

---

### 6. product_variants

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Variant identifier |
| product_id | uuid | NOT NULL, FK -> products(id) ON DELETE CASCADE | Parent product |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant (denormalized for query performance) |
| name | varchar(255) | NOT NULL | Variant label, e.g. "Large / Red" |
| sku | varchar(100) | nullable | Variant-level SKU |
| barcode | varchar(100) | nullable | Variant-level barcode |
| selling_price | numeric(12,2) | nullable | Overrides product selling_price when set |
| cost_price | numeric(12,2) | nullable | Variant-level cost price |
| is_active | boolean | NOT NULL, DEFAULT true | Soft-delete flag |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, product_id)`
- UNIQUE on `(tenant_id, sku)` WHERE sku IS NOT NULL
- UNIQUE on `(tenant_id, barcode)` WHERE barcode IS NOT NULL

**Relationships:**
- N:1 with `products`, `tenants`
- 1:N with `inventory`, `sale_items`

---

### 7. product_images

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Image record identifier |
| product_id | uuid | NOT NULL, FK -> products(id) ON DELETE CASCADE | Owning product |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| url | varchar(500) | NOT NULL | Full URL to original image |
| thumbnail_url | varchar(500) | nullable | URL to resized thumbnail |
| sort_order | integer | NOT NULL, DEFAULT 0 | Display order |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, product_id, sort_order)`

**Relationships:**
- N:1 with `products`, `tenants`

---

### 8. inventory

One row per (tenant, product, variant) combination. Variant-less products use `variant_id = NULL`.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Inventory record identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| product_id | uuid | NOT NULL, FK -> products(id) ON DELETE CASCADE | Product reference |
| variant_id | uuid | nullable, FK -> product_variants(id) ON DELETE CASCADE | Variant reference (NULL for base product) |
| quantity | integer | NOT NULL, DEFAULT 0 | Current stock on hand |
| low_stock_threshold | integer | NOT NULL, DEFAULT 10 | Alert fires when quantity falls to or below this |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last quantity update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `(tenant_id, product_id, variant_id)` — enforces one record per SKU position. Note: NULL variant_id requires application logic since `NULL != NULL` in SQL unique constraints. Use a partial unique index: `UNIQUE(tenant_id, product_id) WHERE variant_id IS NULL` plus `UNIQUE(tenant_id, product_id, variant_id) WHERE variant_id IS NOT NULL`.
- INDEX on `(tenant_id, product_id)`

**Relationships:**
- N:1 with `tenants`, `products`, `product_variants`
- 1:N with `inventory_adjustments`

---

### 9. inventory_adjustments

Append-only audit log of every stock change (sales, returns, manual corrections).

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Adjustment record identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| inventory_id | uuid | NOT NULL, FK -> inventory(id) ON DELETE RESTRICT | Affected inventory record |
| adjusted_by | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | User who made the change |
| previous_quantity | integer | NOT NULL | Stock level before adjustment |
| new_quantity | integer | NOT NULL | Stock level after adjustment |
| reason | text | NOT NULL | Human-readable reason (e.g. "sale:uuid", "manual:shrinkage") |
| created_at | timestamptz | NOT NULL, DEFAULT now() | When the adjustment occurred |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, inventory_id, created_at)`
- INDEX on `(tenant_id, adjusted_by)`

**Relationships:**
- N:1 with `tenants`, `inventory`, `tenant_users`

---

### 10. customers

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Customer identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| name | varchar(255) | NOT NULL | Customer name |
| phone | varchar(15) | nullable | Contact phone |
| email | varchar(255) | nullable | Contact email |
| address | text | nullable | Delivery / billing address |
| gstin | varchar(15) | nullable | Customer GSTIN for B2B invoicing |
| notes | text | nullable | Internal notes |
| credit_balance | numeric(12,2) | NOT NULL, DEFAULT 0, CHECK >= 0 | Outstanding store credit from refunds |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, phone)`
- INDEX on `(tenant_id, name)`

**Relationships:**
- N:1 with `tenants`
- 1:N with `sales`, `held_sales`

---

### 11. tax_configs

Master mapping of HSN/SAC codes to GST rates for a tenant. Products reference this via `hsn_sac_code`.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Tax config identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| hsn_sac_code | varchar(20) | NOT NULL | HSN or SAC code |
| description | varchar(255) | nullable | Human-readable description of goods/services |
| cgst_rate | numeric(5,2) | NOT NULL, CHECK >= 0 | Central GST rate (%) |
| sgst_rate | numeric(5,2) | NOT NULL, CHECK >= 0 | State GST rate (%) |
| igst_rate | numeric(5,2) | NOT NULL, CHECK >= 0 | Integrated GST rate (%) — typically cgst_rate + sgst_rate |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |
| updated_at | timestamptz | NOT NULL, DEFAULT now() | Last update timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `(tenant_id, hsn_sac_code)`

**Constraints:**
- `igst_rate = cgst_rate + sgst_rate` enforced at application layer (CHECK constraint optional)

**Relationships:**
- N:1 with `tenants`

---

### 12. shifts

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Shift identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| cashier_id | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | Cashier who owns this shift |
| opened_at | timestamptz | NOT NULL | When shift started |
| closed_at | timestamptz | nullable | When shift ended (NULL = open) |
| opening_cash | numeric(12,2) | NOT NULL, CHECK >= 0 | Cash in drawer at shift open |
| closing_cash | numeric(12,2) | nullable | Cash counted at shift close |
| expected_cash | numeric(12,2) | nullable | Calculated: opening_cash + cash_sales - cash_refunds |
| cash_discrepancy | numeric(12,2) | nullable | closing_cash - expected_cash |
| status | varchar(20) | NOT NULL, DEFAULT 'open', CHECK IN ('open','closed') | Current shift state |
| notes | text | nullable | Shift notes or discrepancy explanation |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, cashier_id, status)`
- Partial UNIQUE on `(tenant_id, cashier_id) WHERE status = 'open'` — enforces one open shift per cashier

**Relationships:**
- N:1 with `tenants`, `tenant_users`
- 1:N with `sales`

---

### 13. sales

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Sale identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| customer_id | uuid | nullable, FK -> customers(id) ON DELETE SET NULL | Associated customer (walk-in = NULL) |
| cashier_id | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | Cashier who processed the sale |
| shift_id | uuid | nullable, FK -> shifts(id) ON DELETE SET NULL | Active shift at time of sale |
| invoice_number | varchar(50) | nullable | Human-readable invoice number (format: STORE/FY/SEQ) |
| sale_date | timestamptz | NOT NULL, DEFAULT now() | Effective date/time of sale |
| subtotal | numeric(12,2) | NOT NULL, CHECK >= 0 | Sum of line totals before discount and tax |
| discount_amount | numeric(12,2) | NOT NULL, DEFAULT 0, CHECK >= 0 | Computed discount in currency |
| discount_type | varchar(20) | nullable, CHECK IN ('flat','percentage') | Type of discount applied |
| discount_value | numeric(12,2) | nullable | Raw input: amount (flat) or percent value |
| tax_amount | numeric(12,2) | NOT NULL, DEFAULT 0, CHECK >= 0 | Total GST charged |
| total | numeric(12,2) | NOT NULL, CHECK >= 0 | Final amount due: subtotal - discount + tax (if exclusive) |
| status | varchar(20) | NOT NULL, DEFAULT 'completed', CHECK IN ('completed','held','refunded','partially_refunded') | Sale lifecycle state |
| is_inter_state | boolean | NOT NULL, DEFAULT false | true = IGST applies; false = CGST+SGST applies |
| notes | text | nullable | Cashier notes for the sale |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, sale_date DESC)`
- INDEX on `(tenant_id, invoice_number)`
- INDEX on `(tenant_id, customer_id)`
- INDEX on `(tenant_id, cashier_id)`
- INDEX on `(tenant_id, status)`

**Relationships:**
- N:1 with `tenants`, `customers`, `tenant_users` (cashier), `shifts`
- 1:N with `sale_items`, `payments`, `refunds`
- 1:1 with `invoices`

---

### 14. sale_items

Snapshot of product data at time of sale. Product records may change post-sale; this table preserves the exact values billed.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Line item identifier |
| sale_id | uuid | NOT NULL, FK -> sales(id) ON DELETE CASCADE | Parent sale |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| product_id | uuid | NOT NULL, FK -> products(id) ON DELETE RESTRICT | Product reference |
| variant_id | uuid | nullable, FK -> product_variants(id) ON DELETE RESTRICT | Variant reference |
| product_name | varchar(255) | NOT NULL | Snapshot of product name at sale time |
| hsn_sac_code | varchar(20) | nullable | Snapshot of HSN/SAC code at sale time |
| quantity | integer | NOT NULL, CHECK > 0 | Units sold |
| unit_price | numeric(12,2) | NOT NULL, CHECK >= 0 | Snapshot of price per unit at sale time |
| discount_amount | numeric(12,2) | NOT NULL, DEFAULT 0, CHECK >= 0 | Line-level discount amount |
| cgst_rate | numeric(5,2) | nullable | CGST % applied to this line |
| sgst_rate | numeric(5,2) | nullable | SGST % applied to this line |
| igst_rate | numeric(5,2) | nullable | IGST % applied to this line |
| cgst_amount | numeric(12,2) | nullable | CGST amount for this line |
| sgst_amount | numeric(12,2) | nullable | SGST amount for this line |
| igst_amount | numeric(12,2) | nullable | IGST amount for this line |
| line_total | numeric(12,2) | NOT NULL, CHECK >= 0 | (unit_price * quantity) - discount + tax (if exclusive) |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(sale_id)`
- INDEX on `(tenant_id, product_id)`

**Relationships:**
- N:1 with `sales`, `tenants`, `products`, `product_variants`
- 1:N with `refund_items`

---

### 15. payments

A sale can be split across multiple payment methods (e.g. partial UPI + cash). Each method is one row.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Payment identifier |
| sale_id | uuid | NOT NULL, FK -> sales(id) ON DELETE CASCADE | Parent sale |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| method | varchar(20) | NOT NULL, CHECK IN ('cash','upi','card','credit_note') | Payment method |
| amount | numeric(12,2) | NOT NULL, CHECK > 0 | Amount paid via this method |
| reference_number | varchar(100) | nullable | UPI transaction ID, card auth code, credit note number, etc. |
| change_given | numeric(12,2) | NOT NULL, DEFAULT 0, CHECK >= 0 | Change returned to customer (only for cash) |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(sale_id)`
- INDEX on `(tenant_id, method, created_at)`

**Relationships:**
- N:1 with `sales`, `tenants`

---

### 16. invoices

One invoice per sale. Stores GST-compliant details and rendering data separately from the sale record.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Invoice identifier |
| sale_id | uuid | NOT NULL, UNIQUE, FK -> sales(id) ON DELETE CASCADE | Linked sale (1:1) |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| invoice_number | varchar(50) | NOT NULL | Formatted invoice number (mirrors sales.invoice_number) |
| financial_year | varchar(7) | NOT NULL | e.g. "2026-27" |
| sequence_number | integer | NOT NULL | Auto-incrementing per tenant per financial year |
| seller_gstin | varchar(15) | nullable | Snapshot of tenant GSTIN at invoice time |
| seller_address | text | nullable | Snapshot of tenant address |
| seller_state_code | varchar(2) | nullable | Snapshot of tenant state code |
| buyer_name | varchar(255) | nullable | Customer name snapshot |
| buyer_phone | varchar(15) | nullable | Customer phone snapshot |
| buyer_gstin | varchar(15) | nullable | Customer GSTIN snapshot (B2B) |
| pdf_path | varchar(500) | nullable | Storage path to generated PDF invoice |
| thermal_data | jsonb | nullable | Pre-formatted receipt payload for thermal printer |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- UNIQUE on `sale_id`
- UNIQUE on `(tenant_id, financial_year, sequence_number)`
- INDEX on `(tenant_id, financial_year, sequence_number DESC)`

**Relationships:**
- 1:1 with `sales`
- N:1 with `tenants`

---

### 17. refunds

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Refund identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| original_sale_id | uuid | NOT NULL, FK -> sales(id) ON DELETE RESTRICT | Sale being refunded |
| new_sale_id | uuid | nullable, FK -> sales(id) ON DELETE SET NULL | Replacement sale (for exchange scenarios) |
| processed_by | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | Cashier who initiated refund |
| approved_by | uuid | nullable, FK -> tenant_users(id) ON DELETE RESTRICT | Manager who approved (required above threshold) |
| refund_amount | numeric(12,2) | NOT NULL, CHECK > 0 | Total amount refunded |
| refund_method | varchar(20) | NOT NULL, CHECK IN ('cash','credit_note','original_method') | How refund is issued |
| reason | text | nullable | Reason for refund |
| status | varchar(20) | NOT NULL, DEFAULT 'completed', CHECK IN ('pending_approval','completed','rejected') | Refund lifecycle state |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Record creation timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, original_sale_id)`
- INDEX on `(tenant_id, status)`
- INDEX on `(tenant_id, processed_by)`

**Relationships:**
- N:1 with `tenants`, `sales` (original and new), `tenant_users` (processed_by, approved_by)
- 1:N with `refund_items`

---

### 18. refund_items

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Refund line item identifier |
| refund_id | uuid | NOT NULL, FK -> refunds(id) ON DELETE CASCADE | Parent refund |
| sale_item_id | uuid | NOT NULL, FK -> sale_items(id) ON DELETE RESTRICT | Original sale line being refunded |
| quantity | integer | NOT NULL, CHECK > 0 | Units being returned |
| refund_amount | numeric(12,2) | NOT NULL, CHECK > 0 | Amount refunded for this line |

**Indexes:**
- PK on `id`
- INDEX on `(refund_id)`
- INDEX on `(sale_item_id)`

**Relationships:**
- N:1 with `refunds`, `sale_items`

---

### 19. tenant_events

Append-only audit log for all tenant-level actions.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Event identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| actor_id | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE RESTRICT | User who triggered the event |
| action | varchar(100) | NOT NULL | Dot-notation action name, e.g. "sale.created", "refund.approved", "inventory.adjusted" |
| target_type | varchar(50) | nullable | Resource type, e.g. "sale", "product", "refund" |
| target_id | uuid | nullable | PK of the affected resource |
| details | jsonb | nullable | Structured context (before/after values, error info, etc.) |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Event timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, created_at DESC)`
- INDEX on `(tenant_id, action)`
- INDEX on `(tenant_id, target_type, target_id)`

**Relationships:**
- N:1 with `tenants`, `tenant_users`

---

### 20. admin_events

Append-only audit log for platform admin actions. Not tenant-scoped.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Event identifier |
| actor_id | uuid | NOT NULL, FK -> admin_users(id) ON DELETE RESTRICT | Admin who triggered the event |
| action | varchar(100) | NOT NULL | Action name, e.g. "tenant.suspended", "user.created" |
| target_type | varchar(50) | nullable | Resource type, e.g. "tenant", "admin_user" |
| target_id | uuid | nullable | PK of the affected resource |
| details | jsonb | nullable | Structured context |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Event timestamp |

**Indexes:**
- PK on `id`
- INDEX on `(actor_id, created_at DESC)`
- INDEX on `(action)`
- INDEX on `(target_type, target_id)`

**Relationships:**
- N:1 with `admin_users`

---

### 21. held_sales

Temporary cart snapshots. Recalled when the cashier is ready to complete the transaction. Does not affect inventory until converted to a sale.

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, DEFAULT gen_random_uuid() | Held sale identifier |
| tenant_id | uuid | NOT NULL, FK -> tenants(id) ON DELETE CASCADE | Owning tenant |
| cashier_id | uuid | NOT NULL, FK -> tenant_users(id) ON DELETE CASCADE | Cashier who parked the cart |
| cart_data | jsonb | NOT NULL | Serialized cart: array of {product_id, variant_id, name, quantity, unit_price, tax_rate, ...} |
| customer_id | uuid | nullable, FK -> customers(id) ON DELETE SET NULL | Pre-selected customer |
| notes | text | nullable | Cashier notes for recall |
| created_at | timestamptz | NOT NULL, DEFAULT now() | When cart was parked |

**Indexes:**
- PK on `id`
- INDEX on `(tenant_id, cashier_id)`
- INDEX on `(tenant_id, created_at)`

**Relationships:**
- N:1 with `tenants`, `tenant_users`, `customers`

---

## Summary: Relationship Map

| Relationship | Type | Notes |
|---|---|---|
| tenants -> tenant_users | 1:N | Scoped by tenant |
| tenants -> product_categories | 1:N | Scoped by tenant |
| tenants -> products | 1:N | Scoped by tenant |
| tenants -> customers | 1:N | Scoped by tenant |
| tenants -> sales | 1:N | Scoped by tenant |
| tenants -> shifts | 1:N | Scoped by tenant |
| tenants -> inventory | 1:N | Scoped by tenant |
| tenants -> tax_configs | 1:N | Scoped by tenant |
| tenants -> held_sales | 1:N | Scoped by tenant |
| tenants -> tenant_events | 1:N | Scoped by tenant |
| product_categories -> product_categories | self 1:N | parent_id, max 2 levels by convention |
| product_categories -> products | 1:N | nullable |
| products -> product_variants | 1:N | |
| products -> product_images | 1:N | ordered by sort_order |
| products -> inventory | 1:N | one row per product+variant combo |
| products -> sale_items | 1:N | |
| product_variants -> inventory | 1:N | |
| product_variants -> sale_items | 1:N | nullable |
| inventory -> inventory_adjustments | 1:N | append-only log |
| customers -> sales | 1:N | nullable (walk-in allowed) |
| customers -> held_sales | 1:N | nullable |
| tenant_users -> sales | 1:N | as cashier |
| tenant_users -> shifts | 1:N | owns shift |
| tenant_users -> refunds | 1:N | as processed_by or approved_by |
| tenant_users -> inventory_adjustments | 1:N | as adjusted_by |
| shifts -> sales | 1:N | nullable |
| sales -> sale_items | 1:N | |
| sales -> payments | 1:N | split payments supported |
| sales -> invoices | 1:1 | |
| sales -> refunds | 1:N | via original_sale_id |
| refunds -> refund_items | 1:N | |
| sale_items -> refund_items | 1:N | |
| admin_users -> admin_events | 1:N | platform audit |
