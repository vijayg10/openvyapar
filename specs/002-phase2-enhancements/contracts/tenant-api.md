# Tenant API Contracts — Phase 2

**Base URL**: `http://localhost:4000/api`
**Auth**: JWT Bearer token (includes `tenantId`, `userId`, `role`, `branchId`)

All endpoints require authentication unless noted. Existing Phase 1 endpoints are updated to accept an optional `branch_id` query parameter (defaults to the user's assigned branch).

---

## Branch Management

### POST /branches
Create a new branch. **Owner only.**

**Request:**
```json
{
  "code": "BR01",
  "name": "Downtown Store",
  "address": "123 Main St, Bangalore",
  "phone": "9876543210",
  "email": "downtown@samplestore.com",
  "state_code": "29"
}
```

**Response (201):**
```json
{
  "id": "uuid",
  "tenant_id": "uuid",
  "code": "BR01",
  "name": "Downtown Store",
  "address": "123 Main St, Bangalore",
  "phone": "9876543210",
  "email": "downtown@samplestore.com",
  "state_code": "29",
  "manager_id": null,
  "is_active": true,
  "created_at": "2026-05-14T10:00:00Z"
}
```

### GET /branches
List all branches for the tenant. **Owner only.**

**Query params:** `is_active` (boolean, optional)

**Response (200):**
```json
{
  "branches": [
    { "id": "uuid", "code": "BR01", "name": "Downtown Store", "is_active": true, "manager_name": "Raj Kumar" }
  ]
}
```

### GET /branches/:id
Get branch details. **Owner or assigned manager.**

### PUT /branches/:id
Update branch details. **Owner only.**

### PUT /branches/:id/assign-manager
Assign a manager to a branch. **Owner only.**

**Request:** `{ "manager_id": "uuid" }`

### PUT /branches/:id/deactivate
Deactivate a branch. **Owner only.** Prevents new sales but preserves data.

---

## Stock Transfers

### POST /stock-transfers
Create an instant stock transfer between branches. **Owner or manager of source branch.**

**Request:**
```json
{
  "from_branch_id": "uuid",
  "to_branch_id": "uuid",
  "items": [
    { "product_id": "uuid", "variant_id": null, "quantity": 30 }
  ],
  "reason": "Restocking Mall Outlet"
}
```

**Response (201):**
```json
{
  "transfers": [
    {
      "id": "uuid",
      "from_branch_id": "uuid",
      "to_branch_id": "uuid",
      "product_id": "uuid",
      "quantity": 30,
      "transferred_by": "uuid",
      "reason": "Restocking Mall Outlet",
      "created_at": "2026-05-14T10:00:00Z"
    }
  ],
  "inventory_updates": {
    "from_branch": { "product_id": "uuid", "new_quantity": 70 },
    "to_branch": { "product_id": "uuid", "new_quantity": 50 }
  }
}
```

**Error (400):** `{ "error": "Insufficient stock at source branch. Available: 20, Requested: 30" }`

### GET /stock-transfers
List transfers. **Owner sees all; manager sees own branch.**

**Query params:** `branch_id`, `from_date`, `to_date`, `product_id`

### GET /stock-transfers/:id
Get transfer details.

---

## Offline Sync

### POST /sync/transactions
Upload offline transactions in batch. **Cashier or above.**

**Request:**
```json
{
  "terminal_id": "terminal-001",
  "transactions": [
    {
      "temp_invoice_number": "OFFLINE-001",
      "sale_date": "2026-05-14T09:00:00Z",
      "branch_id": "uuid",
      "items": [
        { "product_id": "uuid", "variant_id": null, "quantity": 2, "unit_price": 250.00 }
      ],
      "payments": [
        { "method": "cash", "amount": 500.00 }
      ],
      "customer_id": null,
      "discount_type": "percentage",
      "discount_value": 5,
      "is_inter_state": false
    }
  ]
}
```

**Response (200):**
```json
{
  "synced": [
    { "temp_invoice_number": "OFFLINE-001", "permanent_invoice_number": "BR01/2026-27/0043", "sale_id": "uuid", "status": "success" }
  ],
  "conflicts": [
    { "temp_invoice_number": "OFFLINE-003", "sale_id": "uuid", "conflict_type": "stock_negative", "details": { "product_id": "uuid", "expected_stock": 5, "actual_stock": -2 } }
  ]
}
```

### GET /sync/catalog
Download product catalog snapshot for offline caching. **Any authenticated user.**

**Response (200):**
```json
{
  "products": [...],
  "variants": [...],
  "categories": [...],
  "tax_configs": [...],
  "tenant_settings": { "offline_max_discount_percent": 10, "offline_max_duration_hours": 48 },
  "synced_at": "2026-05-14T10:00:00Z"
}
```

### GET /sync/conflicts
List sync conflicts for the branch. **Manager or owner.**

**Query params:** `branch_id`, `resolution_status`

### PUT /sync/conflicts/:id
Resolve a sync conflict. **Manager or owner.**

**Request:** `{ "resolution_status": "resolved", "notes": "Adjusted inventory manually" }`

---

## Payment Gateway

### POST /payments/create-order
Create a payment gateway order and generate UPI QR code. **Cashier or above.**

**Request:**
```json
{
  "sale_id": "uuid",
  "amount": 500.00,
  "method": "upi"
}
```

**Response (200):**
```json
{
  "gateway_order_id": "order_xxx",
  "qr_code_url": "https://rzp.io/qr/xxx.png",
  "qr_code_svg": "<svg>...</svg>",
  "amount": 500.00,
  "expires_at": "2026-05-14T10:05:00Z"
}
```

### GET /payments/:saleId/verification-status
Poll for payment verification status. **Cashier or above.**

**Response (200):**
```json
{
  "status": "verified",
  "gateway_payment_id": "pay_xxx",
  "verified_at": "2026-05-14T10:01:30Z"
}
```

**Response (200 — still pending):**
```json
{
  "status": "pending",
  "elapsed_seconds": 45,
  "timeout_seconds": 120
}
```

### POST /payments/:saleId/manual-verify
Manually verify a payment when gateway is unreachable. **Cashier or above.**

**Request:** `{ "reference_number": "UPI-REF-12345" }`

---

## Webhooks (No Auth — Signature Verified)

### POST /webhooks/razorpay
Receive payment event from Razorpay. **No JWT auth — validates webhook signature.**

**Headers:** `x-razorpay-signature: <HMAC-SHA256 signature>`

**Request body:** Razorpay event payload (`payment.captured`, `payment.failed`)

**Response (200):** `{ "ok": true }`

---

## Printer (Calls to Local Print Agent)

These are not backend endpoints — they are served by the `print-agent` package running on `localhost:8899` on the POS terminal.

### POST localhost:8899/print
Send a receipt to the configured printer.

**Request:**
```json
{
  "store_name": "Sample Store - Downtown",
  "gstin": "29AABCT1234L1ZP",
  "invoice_number": "BR01/2026-27/0043",
  "date": "2026-05-14T10:00:00Z",
  "items": [
    { "name": "Basmati Rice 5kg", "hsn": "1006", "qty": 2, "price": 250.00, "cgst": 12.50, "sgst": 12.50, "total": 525.00 }
  ],
  "subtotal": 500.00,
  "discount": 25.00,
  "cgst_total": 23.75,
  "sgst_total": 23.75,
  "total": 522.50,
  "payments": [{ "method": "UPI", "amount": 522.50, "ref": "UPI-REF-12345" }],
  "barcode_data": "BR01/2026-27/0043",
  "paper_width": "80mm"
}
```

**Response (200):** `{ "status": "printed", "job_id": "job-001" }`
**Response (503):** `{ "status": "queued", "error": "Printer disconnected", "job_id": "job-002" }`

### GET localhost:8899/printers
List detected printers.

### GET localhost:8899/status
Health check.

---

## Updated Phase 1 Endpoints

The following existing endpoints gain `branch_id` scoping:

| Endpoint | Change |
|----------|--------|
| `GET /sales` | Add `branch_id` query param. Default: user's assigned branch. Owner can pass `branch_id=all`. |
| `POST /sales` | Include `branch_id` in request body (defaults to user's assigned branch). |
| `GET /inventory` | Add `branch_id` query param. Required. |
| `POST /inventory/adjustments` | Include `branch_id` in request body. |
| `GET /reports/dashboard` | Add `branch_id` query param. `branch_id=all` for consolidated view (owner only). |
| `GET /reports/sales` | Add `branch_id` query param. |
| `GET /reports/products` | Add `branch_id` query param. |
| `GET /reports/tax` | Add `branch_id` query param. |
| `GET /reports/inventory` | Add `branch_id` query param. |
| `GET /reports/cashier` | Add `branch_id` query param. |
| `GET /shifts` | Add `branch_id` query param. |
| `POST /shifts/open` | Include `branch_id`. |
| `GET /held-sales` | Add `branch_id` query param. |
| `POST /held-sales` | Include `branch_id`. |

---

## Cloud Storage (Image Upload)

### POST /images/upload-url
Generate a presigned upload URL for direct browser-to-cloud upload. **Manager or owner.**

**Request:**
```json
{
  "product_id": "uuid",
  "file_name": "product-photo.jpg",
  "content_type": "image/jpeg",
  "file_size": 2048576
}
```

**Response (200):**
```json
{
  "upload_url": "https://r2.example.com/presigned-put-url?...",
  "storage_key": "tenants/uuid/products/uuid/product-photo.jpg",
  "expires_at": "2026-05-14T11:00:00Z"
}
```

---

## Language Preferences

### PUT /users/me/language
Update the current user's language preference. **Any authenticated user.**

**Request:**
```json
{
  "language": "hi"
}
```

**Response (200):**
```json
{
  "language_preference": "hi",
  "effective_language": "hi"
}
```

**Validation:** `language` must be one of: `en`, `hi`, `ta`, `te`, `kn`, `mr`, `bn`, `gu`

### GET /users/me/language
Get the current user's effective language (resolved from user preference > tenant default > en).

**Response (200):**
```json
{
  "user_preference": "hi",
  "tenant_default": "en",
  "effective_language": "hi",
  "available_languages": ["en", "hi", "ta", "te", "kn", "mr", "bn", "gu"]
}
```

### PUT /settings/language
Update the tenant's default language. **Owner only.**

**Request:** `{ "default_language": "kn" }`

**Response (200):** `{ "default_language": "kn" }`

---

### POST /images/confirm-upload
Confirm upload completed. Backend processes (resize, thumbnail) and updates DB. **Manager or owner.**

**Request:**
```json
{
  "product_id": "uuid",
  "storage_key": "tenants/uuid/products/uuid/product-photo.jpg"
}
```

**Response (200):**
```json
{
  "image_id": "uuid",
  "cdn_url": "https://cdn.example.com/tenants/uuid/products/uuid/product-photo.jpg",
  "cdn_thumbnail_url": "https://cdn.example.com/tenants/uuid/products/uuid/product-photo-thumb.jpg"
}
```
