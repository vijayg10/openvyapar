# Tenant API Contracts

**Base URL**: `http://localhost:4000`
**API Prefix**: `/api`
**Phase**: 1 MVP

---

## Common Conventions

### Authentication

All protected endpoints require a JWT bearer token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

The `tenant_id` is extracted from the JWT payload. All queries are automatically scoped to the authenticated tenant — no cross-tenant data is accessible.

### Role Hierarchy

Roles are additive — higher roles include all lower-role permissions.

| Role    | Capabilities                                               |
|---------|------------------------------------------------------------|
| cashier | Billing, customer lookup, own shift reports                |
| manager | cashier + product/inventory/category management, reports   |
| owner   | manager + user management, settings, tax reports           |

In endpoint descriptions:
- `cashier+` = cashier, manager, or owner
- `manager+` = manager or owner
- `owner+` = owner only
- `public` = no auth required

### Pagination (all list endpoints)

All `GET` list endpoints accept these query parameters:

| Parameter  | Type    | Default       | Description                     |
|------------|---------|---------------|---------------------------------|
| page       | integer | 1             | Page number (1-indexed)         |
| limit      | integer | 20            | Items per page (max 100)        |
| sort       | string  | created_at    | Field to sort by                |
| order      | string  | desc          | Sort direction: `asc` or `desc` |

### Response Envelope

**Success:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150
  }
}
```
`meta` is only present on paginated list responses.

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### Common Error Codes

| HTTP Status | Code                    | When                                        |
|-------------|-------------------------|---------------------------------------------|
| 400         | VALIDATION_ERROR        | Request body or query params fail validation|
| 401         | UNAUTHORIZED            | Missing or invalid JWT                      |
| 403         | FORBIDDEN               | Role insufficient for this endpoint         |
| 404         | NOT_FOUND               | Resource does not exist for this tenant     |
| 409         | CONFLICT                | Unique constraint violation (SKU, phone)    |
| 422         | UNPROCESSABLE           | Business rule violation                     |
| 500         | INTERNAL_ERROR          | Unexpected server error                     |

---

## Health

### GET /api/health

Health check for load balancers and monitoring.

**Auth**: public

**Response 200:**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-05-14T10:30:00.000Z",
    "version": "1.0.0"
  }
}
```

---

### GET /api/metrics

Prometheus-format metrics endpoint for internal monitoring.

**Auth**: public (restrict to internal network in production)

**Response 200:** `text/plain` — Prometheus exposition format.

---

## Auth

### POST /api/auth/login

Authenticate a tenant user using phone number and password.

**Auth**: public

**Request Body:**
```json
{
  "phone": "string",      // required — E.164 format, e.g. "9876543210"
  "password": "string"    // required — plaintext (transmitted over HTTPS)
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "token": "string",              // JWT bearer token
    "expires_at": "string",         // ISO 8601 datetime
    "user": {
      "id": "string",               // UUID
      "name": "string",
      "phone": "string",
      "role": "owner | manager | cashier",
      "tenant_id": "string"         // UUID
    },
    "tenant": {
      "id": "string",               // UUID
      "name": "string",
      "gstin": "string",
      "state_code": "string"        // 2-digit GST state code
    }
  }
}
```

**Errors:**

| Status | Code               | Message                          |
|--------|--------------------|----------------------------------|
| 400    | VALIDATION_ERROR   | phone and password are required  |
| 401    | INVALID_CREDENTIALS| Invalid phone number or password |
| 403    | ACCOUNT_INACTIVE   | User account has been deactivated|

---

### POST /api/auth/shift/open

Open a cashier shift with an opening cash count. A user may only have one open shift at a time.

**Auth**: cashier+

**Request Body:**
```json
{
  "opening_cash": "number"    // required — amount in INR (e.g. 5000.00)
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "shift_id": "string",           // UUID
    "opened_at": "string",          // ISO 8601 datetime
    "opening_cash": "number",
    "cashier": {
      "id": "string",
      "name": "string"
    }
  }
}
```

**Errors:**

| Status | Code              | Message                              |
|--------|-------------------|--------------------------------------|
| 400    | VALIDATION_ERROR  | opening_cash must be a positive number|
| 422    | SHIFT_ALREADY_OPEN| A shift is already open for this user|

---

### POST /api/auth/shift/close

Close the currently open shift with a closing cash count. Generates a shift summary.

**Auth**: cashier+

**Request Body:**
```json
{
  "closing_cash": "number"    // required — actual cash counted at close
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "shift_id": "string",
    "opened_at": "string",
    "closed_at": "string",
    "opening_cash": "number",
    "closing_cash": "number",
    "expected_cash": "number",          // opening_cash + total cash receipts - cash refunds
    "discrepancy": "number",            // closing_cash - expected_cash (negative = short)
    "total_sales": "number",
    "total_transactions": "integer",
    "total_refunds": "number",
    "payment_summary": {
      "cash": "number",
      "upi": "number",
      "card": "number"
    }
  }
}
```

**Errors:**

| Status | Code           | Message                 |
|--------|----------------|-------------------------|
| 400    | VALIDATION_ERROR| closing_cash must be a positive number |
| 422    | NO_OPEN_SHIFT  | No open shift found for this user      |

---

## Products

### GET /api/products

List all products for the tenant with optional search, category filter, and pagination.

**Auth**: manager+

**Query Parameters:**

| Parameter   | Type    | Description                                          |
|-------------|---------|------------------------------------------------------|
| page        | integer | Page number (default: 1)                             |
| limit       | integer | Items per page (default: 20, max: 100)               |
| sort        | string  | Sort field: `name`, `created_at`, `selling_price`   |
| order       | string  | `asc` or `desc` (default: `desc`)                   |
| category_id | string  | Filter by category UUID (includes subcategories)     |
| search      | string  | Text search across name, SKU, barcode                |
| active      | boolean | Filter by active status (default: true)              |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "sku": "string",
      "barcode": "string | null",
      "hsn_code": "string",
      "selling_price": "number",
      "cost_price": "number",
      "tax_rate": "number",             // percentage, e.g. 18
      "category": {
        "id": "string",
        "name": "string"
      },
      "stock_quantity": "integer",      // aggregate across all variants
      "low_stock_threshold": "integer",
      "is_active": "boolean",
      "thumbnail_url": "string | null",
      "created_at": "string",
      "updated_at": "string"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150
  }
}
```

---

### POST /api/products

Create a new product.

**Auth**: manager+

**Request Body:**
```json
{
  "name": "string",               // required
  "sku": "string",                // required — unique per tenant
  "barcode": "string | null",     // optional — unique per tenant if provided
  "hsn_code": "string",           // required — HSN or SAC code
  "selling_price": "number",      // required — price in INR
  "cost_price": "number",         // required — cost price in INR
  "tax_rate": "number",           // required — GST rate percentage (0, 5, 12, 18, 28)
  "category_id": "string | null", // optional — UUID of category
  "low_stock_threshold": "integer", // optional — default: 10
  "tax_inclusive": "boolean",     // optional — is selling_price inclusive of tax? default: tenant setting
  "description": "string | null", // optional
  "variants": [                   // optional — omit if no variants
    {
      "name": "string",           // e.g. "Small", "Red"
      "sku": "string",            // unique per tenant
      "barcode": "string | null",
      "selling_price": "number",
      "cost_price": "number",
      "initial_stock": "integer"  // default: 0
    }
  ]
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "sku": "string",
    "barcode": "string | null",
    "hsn_code": "string",
    "selling_price": "number",
    "cost_price": "number",
    "tax_rate": "number",
    "tax_inclusive": "boolean",
    "category_id": "string | null",
    "low_stock_threshold": "integer",
    "description": "string | null",
    "is_active": "boolean",
    "variants": [],
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                         |
|--------|------------------|-------------------------------------------------|
| 400    | VALIDATION_ERROR | name, sku, hsn_code, selling_price are required |
| 409    | CONFLICT         | SKU already exists for this tenant              |
| 409    | CONFLICT         | Barcode already exists for this tenant          |

---

### GET /api/products/:id

Get full product details including variants and images.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Product UUID |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "sku": "string",
    "barcode": "string | null",
    "hsn_code": "string",
    "selling_price": "number",
    "cost_price": "number",
    "tax_rate": "number",
    "tax_inclusive": "boolean",
    "description": "string | null",
    "low_stock_threshold": "integer",
    "is_active": "boolean",
    "category": {
      "id": "string",
      "name": "string",
      "parent_id": "string | null"
    },
    "variants": [
      {
        "id": "string",
        "name": "string",
        "sku": "string",
        "barcode": "string | null",
        "selling_price": "number",
        "cost_price": "number",
        "stock_quantity": "integer",
        "is_active": "boolean"
      }
    ],
    "images": [
      {
        "id": "string",
        "url": "string",
        "thumbnail_url": "string",
        "is_primary": "boolean",
        "sort_order": "integer"
      }
    ],
    "stock_quantity": "integer",
    "created_at": "string",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code      | Message            |
|--------|-----------|--------------------|
| 404    | NOT_FOUND | Product not found  |

---

### PUT /api/products/:id

Update a product's details.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Product UUID |

**Request Body:** All fields optional — only provided fields are updated.
```json
{
  "name": "string",
  "sku": "string",
  "barcode": "string | null",
  "hsn_code": "string",
  "selling_price": "number",
  "cost_price": "number",
  "tax_rate": "number",
  "tax_inclusive": "boolean",
  "category_id": "string | null",
  "low_stock_threshold": "integer",
  "description": "string | null",
  "is_active": "boolean"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "sku": "string",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                         |
|--------|------------------|---------------------------------|
| 404    | NOT_FOUND        | Product not found               |
| 409    | CONFLICT         | SKU already in use              |

---

### DELETE /api/products/:id

Soft-delete a product (sets `is_active: false`). Does not delete historical sales data.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Product UUID |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "message": "Product deactivated successfully"
  }
}
```

**Errors:**

| Status | Code      | Message           |
|--------|-----------|-------------------|
| 404    | NOT_FOUND | Product not found |

---

### GET /api/products/search

Fast product search by barcode, SKU, or name. Intended for POS cart use.

**Auth**: cashier+

**Query Parameters:**

| Parameter | Type   | Required | Description                                           |
|-----------|--------|----------|-------------------------------------------------------|
| q         | string | yes      | Search term — barcode (exact), SKU (exact), or name (prefix/fuzzy) |
| limit     | integer| no       | Max results (default: 10, max: 50)                    |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "sku": "string",
      "barcode": "string | null",
      "selling_price": "number",
      "tax_rate": "number",
      "tax_inclusive": "boolean",
      "stock_quantity": "integer",
      "thumbnail_url": "string | null",
      "variants": [
        {
          "id": "string",
          "name": "string",
          "selling_price": "number",
          "stock_quantity": "integer"
        }
      ]
    }
  ]
}
```

**Errors:**

| Status | Code             | Message                       |
|--------|------------------|-------------------------------|
| 400    | VALIDATION_ERROR | Query parameter q is required |

---

### POST /api/products/:id/images

Upload one or more product images. First uploaded image is set as primary.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Product UUID |

**Content-Type**: `multipart/form-data`

**Form Fields:**

| Field       | Type    | Description                                        |
|-------------|---------|----------------------------------------------------|
| images      | file[]  | required — one or more image files (JPEG, PNG, WEBP) |
| is_primary  | integer | optional — index of image to mark as primary (0-based) |

**Response 201:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "url": "string",
      "thumbnail_url": "string",
      "is_primary": "boolean",
      "sort_order": "integer"
    }
  ]
}
```

**Errors:**

| Status | Code             | Message                                         |
|--------|------------------|-------------------------------------------------|
| 400    | VALIDATION_ERROR | At least one image file is required             |
| 400    | INVALID_FILE     | File type not supported (JPEG, PNG, WEBP only)  |
| 413    | FILE_TOO_LARGE   | File exceeds maximum size of 5MB                |
| 404    | NOT_FOUND        | Product not found                               |

---

## Categories

### GET /api/categories

List all categories as a tree structure.

**Auth**: cashier+

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "parent_id": "string | null",
      "sort_order": "integer",
      "product_count": "integer",
      "children": [
        {
          "id": "string",
          "name": "string",
          "parent_id": "string",
          "sort_order": "integer",
          "product_count": "integer",
          "children": []
        }
      ]
    }
  ]
}
```

---

### POST /api/categories

Create a new category.

**Auth**: manager+

**Request Body:**
```json
{
  "name": "string",               // required
  "parent_id": "string | null",   // optional — UUID of parent category
  "sort_order": "integer"         // optional — display order (default: 0)
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "parent_id": "string | null",
    "sort_order": "integer",
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                            |
|--------|------------------|------------------------------------|
| 400    | VALIDATION_ERROR | name is required                   |
| 404    | NOT_FOUND        | Parent category not found          |
| 409    | CONFLICT         | Category name already exists at this level |

---

### PUT /api/categories/:id

Update a category.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description    |
|-----------|--------|----------------|
| id        | string | Category UUID  |

**Request Body:** All fields optional.
```json
{
  "name": "string",
  "parent_id": "string | null",
  "sort_order": "integer"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "parent_id": "string | null",
    "sort_order": "integer",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                       |
|--------|------------------|-----------------------------------------------|
| 400    | VALIDATION_ERROR | Cannot set a category as its own parent       |
| 404    | NOT_FOUND        | Category not found                            |

---

### DELETE /api/categories/:id

Delete a category. Fails if the category has products assigned to it.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description    |
|-----------|--------|----------------|
| id        | string | Category UUID  |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "message": "Category deleted successfully"
  }
}
```

**Errors:**

| Status | Code          | Message                                            |
|--------|---------------|----------------------------------------------------|
| 404    | NOT_FOUND     | Category not found                                 |
| 422    | UNPROCESSABLE | Category has products assigned — reassign first    |
| 422    | UNPROCESSABLE | Category has subcategories — delete children first |

---

## Inventory

### GET /api/inventory

List inventory stock levels with optional filters.

**Auth**: manager+

**Query Parameters:**

| Parameter       | Type    | Description                                         |
|-----------------|---------|-----------------------------------------------------|
| page            | integer | Page number (default: 1)                            |
| limit           | integer | Items per page (default: 20, max: 100)              |
| category_id     | string  | Filter by category UUID                             |
| low_stock_only  | boolean | If true, return only items at or below threshold    |
| search          | string  | Search by product name, SKU, or barcode             |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "string",
      "product_name": "string",
      "sku": "string",
      "variant_id": "string | null",
      "variant_name": "string | null",
      "stock_quantity": "integer",
      "low_stock_threshold": "integer",
      "is_low_stock": "boolean",
      "last_updated_at": "string"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 80
  }
}
```

---

### PUT /api/inventory/:productId/adjust

Manually adjust stock level for a product or specific variant. Logs the adjustment.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| productId | string | Product UUID |

**Request Body:**
```json
{
  "variant_id": "string | null",    // optional — if null, adjusts base product stock
  "new_quantity": "integer",        // required — absolute new quantity (not a delta)
  "reason": "string"                // required — e.g. "damaged goods", "stocktake correction"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "product_id": "string",
    "variant_id": "string | null",
    "previous_quantity": "integer",
    "new_quantity": "integer",
    "delta": "integer",
    "reason": "string",
    "adjusted_by": {
      "id": "string",
      "name": "string"
    },
    "adjusted_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                     |
|--------|------------------|---------------------------------------------|
| 400    | VALIDATION_ERROR | new_quantity must be a non-negative integer |
| 400    | VALIDATION_ERROR | reason is required                          |
| 404    | NOT_FOUND        | Product not found                           |
| 404    | NOT_FOUND        | Variant not found                           |

---

### GET /api/inventory/low-stock

Return all products and variants currently at or below their low-stock threshold.

**Auth**: manager+

**Query Parameters:**

| Parameter | Type    | Description                       |
|-----------|---------|-----------------------------------|
| page      | integer | Page number (default: 1)          |
| limit     | integer | Items per page (default: 20)      |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "string",
      "product_name": "string",
      "sku": "string",
      "variant_id": "string | null",
      "variant_name": "string | null",
      "stock_quantity": "integer",
      "low_stock_threshold": "integer",
      "shortage": "integer"             // threshold - stock_quantity
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 12
  }
}
```

---

## Customers

### GET /api/customers

List and search customers.

**Auth**: cashier+

**Query Parameters:**

| Parameter | Type    | Description                                       |
|-----------|---------|---------------------------------------------------|
| page      | integer | Page number (default: 1)                          |
| limit     | integer | Items per page (default: 20)                      |
| search    | string  | Search by phone number (exact prefix) or name     |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "phone": "string",
      "email": "string | null",
      "credit_balance": "number",
      "total_purchases": "number",
      "total_transactions": "integer",
      "created_at": "string"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 340
  }
}
```

---

### POST /api/customers

Create a new customer.

**Auth**: cashier+

**Request Body:**
```json
{
  "name": "string",               // required
  "phone": "string",              // required — unique per tenant
  "email": "string | null",       // optional
  "address": "string | null",     // optional
  "gstin": "string | null",       // optional — for B2B invoice
  "notes": "string | null"        // optional
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "email": "string | null",
    "address": "string | null",
    "gstin": "string | null",
    "notes": "string | null",
    "credit_balance": 0,
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                               |
|--------|------------------|---------------------------------------|
| 400    | VALIDATION_ERROR | name and phone are required           |
| 409    | CONFLICT         | Phone number already registered       |

---

### GET /api/customers/:id

Get customer details including purchase history summary.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description   |
|-----------|--------|---------------|
| id        | string | Customer UUID |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "email": "string | null",
    "address": "string | null",
    "gstin": "string | null",
    "notes": "string | null",
    "credit_balance": "number",
    "summary": {
      "total_transactions": "integer",
      "total_spend": "number",
      "average_ticket": "number",
      "last_purchase_at": "string | null"
    },
    "recent_purchases": [
      {
        "sale_id": "string",
        "invoice_number": "string",
        "date": "string",
        "total": "number",
        "payment_status": "string"
      }
    ],
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code      | Message             |
|--------|-----------|---------------------|
| 404    | NOT_FOUND | Customer not found  |

---

### PUT /api/customers/:id

Update a customer's profile.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description   |
|-----------|--------|---------------|
| id        | string | Customer UUID |

**Request Body:** All fields optional.
```json
{
  "name": "string",
  "phone": "string",
  "email": "string | null",
  "address": "string | null",
  "gstin": "string | null",
  "notes": "string | null"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                    |
|--------|------------------|----------------------------|
| 404    | NOT_FOUND        | Customer not found         |
| 409    | CONFLICT         | Phone number already in use|

---

## Sales

### POST /api/sales

Create and complete a sale from a cart. Atomically records the sale, updates inventory, and generates an invoice.

**Auth**: cashier+

**Request Body:**
```json
{
  "items": [                        // required — at least one item
    {
      "product_id": "string",       // required
      "variant_id": "string | null",// optional
      "quantity": "integer",        // required — positive integer
      "unit_price": "number",       // required — price at time of sale (in case of manual override)
      "discount_type": "flat | percent | null",  // optional
      "discount_value": "number | null"          // optional
    }
  ],
  "customer_id": "string | null",   // optional
  "discount": {                     // optional — sale-level discount
    "type": "flat | percent",
    "value": "number",
    "approved_by": "string | null"  // manager user ID if above threshold
  },
  "payments": [                     // required — at least one payment
    {
      "method": "cash | upi | card",
      "amount": "number",
      "reference": "string | null", // optional — UPI transaction ID, card last 4 digits
      "change_given": "number | null" // for cash payments
    }
  ],
  "is_inter_state": "boolean",      // optional — if true, IGST instead of CGST+SGST; default: false
  "notes": "string | null"          // optional
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "sale_id": "string",
    "invoice_number": "string",         // e.g. "STORE01/2026-27/0042"
    "date": "string",
    "subtotal": "number",
    "discount": "number",
    "tax_total": "number",
    "total": "number",
    "items": [
      {
        "product_id": "string",
        "product_name": "string",
        "variant_id": "string | null",
        "variant_name": "string | null",
        "quantity": "integer",
        "unit_price": "number",
        "discount": "number",
        "tax_amount": "number",
        "line_total": "number"
      }
    ],
    "tax_summary": {
      "cgst": "number",
      "sgst": "number",
      "igst": "number"
    },
    "payments": [
      {
        "method": "string",
        "amount": "number",
        "reference": "string | null",
        "change_given": "number | null"
      }
    ],
    "customer_id": "string | null",
    "cashier": {
      "id": "string",
      "name": "string"
    },
    "invoice_url": "string"             // link to invoice PDF
  }
}
```

**Errors:**

| Status | Code                    | Message                                          |
|--------|-------------------------|--------------------------------------------------|
| 400    | VALIDATION_ERROR        | items and payments are required                  |
| 404    | NOT_FOUND               | Product not found: {product_id}                  |
| 422    | INSUFFICIENT_STOCK      | Insufficient stock for {product_name}            |
| 422    | PAYMENT_SHORTFALL       | Total payment amount is less than sale total     |
| 422    | DISCOUNT_APPROVAL_REQUIRED | Discount exceeds threshold — manager approval required |
| 422    | NO_OPEN_SHIFT           | Cashier must open a shift before creating sales  |

---

### GET /api/sales

List sales with date range and cashier filters.

**Auth**: manager+

**Query Parameters:**

| Parameter  | Type    | Description                                         |
|------------|---------|-----------------------------------------------------|
| page       | integer | Page number (default: 1)                            |
| limit      | integer | Items per page (default: 20)                        |
| from       | string  | Start date ISO 8601 (inclusive)                     |
| to         | string  | End date ISO 8601 (inclusive)                       |
| cashier_id | string  | Filter by cashier user UUID                         |
| customer_id| string  | Filter by customer UUID                             |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "sale_id": "string",
      "invoice_number": "string",
      "date": "string",
      "customer": {
        "id": "string | null",
        "name": "string | null"
      },
      "cashier": {
        "id": "string",
        "name": "string"
      },
      "subtotal": "number",
      "discount": "number",
      "tax_total": "number",
      "total": "number",
      "payment_methods": ["cash", "upi"],
      "has_refund": "boolean"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 500
  }
}
```

---

### GET /api/sales/:id

Get full sale details including line items and payments.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| id        | string | Sale UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "sale_id": "string",
    "invoice_number": "string",
    "date": "string",
    "customer": {
      "id": "string | null",
      "name": "string | null",
      "phone": "string | null"
    },
    "cashier": {
      "id": "string",
      "name": "string"
    },
    "items": [
      {
        "sale_item_id": "string",
        "product_id": "string",
        "product_name": "string",
        "hsn_code": "string",
        "variant_id": "string | null",
        "variant_name": "string | null",
        "quantity": "integer",
        "unit_price": "number",
        "discount": "number",
        "tax_rate": "number",
        "tax_amount": "number",
        "line_total": "number",
        "refunded_quantity": "integer"
      }
    ],
    "subtotal": "number",
    "discount": "number",
    "tax_summary": {
      "cgst": "number",
      "sgst": "number",
      "igst": "number"
    },
    "tax_total": "number",
    "total": "number",
    "payments": [
      {
        "id": "string",
        "method": "string",
        "amount": "number",
        "reference": "string | null",
        "change_given": "number | null"
      }
    ],
    "refunds": [
      {
        "refund_id": "string",
        "amount": "number",
        "method": "string",
        "date": "string"
      }
    ],
    "is_inter_state": "boolean",
    "notes": "string | null"
  }
}
```

**Errors:**

| Status | Code      | Message         |
|--------|-----------|-----------------|
| 404    | NOT_FOUND | Sale not found  |

---

### POST /api/sales/:id/refund

Process a partial or full refund against an original sale.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| id        | string | Sale UUID   |

**Request Body:**
```json
{
  "items": [                          // required — items to refund
    {
      "sale_item_id": "string",       // required
      "quantity": "integer"           // required — must not exceed original - already refunded
    }
  ],
  "refund_method": "cash | upi | card | credit_note", // required
  "reason": "string",                 // required
  "approved_by": "string | null"      // manager user ID if above threshold
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "refund_id": "string",
    "sale_id": "string",
    "refund_amount": "number",
    "refund_method": "string",
    "reason": "string",
    "items_refunded": [
      {
        "sale_item_id": "string",
        "product_name": "string",
        "quantity": "integer",
        "refund_amount": "number"
      }
    ],
    "approved_by": "string | null",
    "processed_by": {
      "id": "string",
      "name": "string"
    },
    "processed_at": "string"
  }
}
```

**Errors:**

| Status | Code                       | Message                                            |
|--------|----------------------------|----------------------------------------------------|
| 400    | VALIDATION_ERROR           | items, refund_method, and reason are required      |
| 404    | NOT_FOUND                  | Sale not found                                     |
| 422    | ALREADY_REFUNDED           | Item has already been fully refunded               |
| 422    | QUANTITY_EXCEEDS_ORIGINAL  | Refund quantity exceeds sold quantity              |
| 422    | APPROVAL_REQUIRED          | Refund amount exceeds threshold — manager approval required |

---

### POST /api/sales/hold

Park a sale in progress to resume later.

**Auth**: cashier+

**Request Body:**
```json
{
  "items": [
    {
      "product_id": "string",
      "variant_id": "string | null",
      "quantity": "integer",
      "unit_price": "number"
    }
  ],
  "customer_id": "string | null",
  "notes": "string | null"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "held_sale_id": "string",
    "held_at": "string",
    "item_count": "integer",
    "estimated_total": "number",
    "notes": "string | null"
  }
}
```

**Errors:**

| Status | Code             | Message                       |
|--------|------------------|-------------------------------|
| 400    | VALIDATION_ERROR | items must contain at least one item |

---

### GET /api/sales/held

List all currently held (parked) sales for the tenant.

**Auth**: cashier+

**Query Parameters:**

| Parameter | Type    | Description              |
|-----------|---------|--------------------------|
| page      | integer | Page number (default: 1) |
| limit     | integer | Items per page           |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "held_sale_id": "string",
      "held_at": "string",
      "held_by": {
        "id": "string",
        "name": "string"
      },
      "customer": {
        "id": "string | null",
        "name": "string | null"
      },
      "item_count": "integer",
      "estimated_total": "number",
      "notes": "string | null"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 3
  }
}
```

---

### POST /api/sales/held/:id/recall

Recall a held sale into the active cart state.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description      |
|-----------|--------|------------------|
| id        | string | Held sale UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "held_sale_id": "string",
    "items": [
      {
        "product_id": "string",
        "product_name": "string",
        "variant_id": "string | null",
        "variant_name": "string | null",
        "quantity": "integer",
        "unit_price": "number",
        "current_stock": "integer"        // current stock at time of recall
      }
    ],
    "customer_id": "string | null",
    "notes": "string | null"
  }
}
```

**Errors:**

| Status | Code      | Message              |
|--------|-----------|----------------------|
| 404    | NOT_FOUND | Held sale not found  |

---

### DELETE /api/sales/held/:id

Discard a held sale permanently.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description    |
|-----------|--------|----------------|
| id        | string | Held sale UUID |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "held_sale_id": "string",
    "message": "Held sale discarded"
  }
}
```

**Errors:**

| Status | Code      | Message              |
|--------|-----------|----------------------|
| 404    | NOT_FOUND | Held sale not found  |

---

## Invoices

### GET /api/invoices/:saleId

Get structured invoice data for a sale.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| saleId    | string | Sale UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "invoice_number": "string",
    "date": "string",
    "seller": {
      "name": "string",
      "address": "string",
      "gstin": "string",
      "state_code": "string",
      "phone": "string | null",
      "email": "string | null"
    },
    "buyer": {
      "name": "string | null",
      "address": "string | null",
      "gstin": "string | null",
      "phone": "string | null"
    },
    "items": [
      {
        "description": "string",
        "hsn_code": "string",
        "quantity": "integer",
        "unit_price": "number",
        "discount": "number",
        "taxable_amount": "number",
        "cgst_rate": "number",
        "cgst_amount": "number",
        "sgst_rate": "number",
        "sgst_amount": "number",
        "igst_rate": "number",
        "igst_amount": "number",
        "line_total": "number"
      }
    ],
    "subtotal": "number",
    "total_discount": "number",
    "taxable_total": "number",
    "tax_summary": [
      {
        "hsn_code": "string",
        "taxable_amount": "number",
        "cgst_rate": "number",
        "cgst_amount": "number",
        "sgst_rate": "number",
        "sgst_amount": "number",
        "igst_rate": "number",
        "igst_amount": "number"
      }
    ],
    "total_tax": "number",
    "grand_total": "number",
    "amount_in_words": "string",
    "payments": [
      {
        "method": "string",
        "amount": "number"
      }
    ],
    "is_inter_state": "boolean"
  }
}
```

**Errors:**

| Status | Code      | Message         |
|--------|-----------|-----------------|
| 404    | NOT_FOUND | Sale not found  |

---

### GET /api/invoices/:saleId/pdf

Download the GST-compliant invoice as a PDF (A4 format).

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| saleId    | string | Sale UUID   |

**Response 200:**

`Content-Type: application/pdf`
`Content-Disposition: attachment; filename="INV-{invoice_number}.pdf"`

Binary PDF stream.

**Errors:**

| Status | Code      | Message         |
|--------|-----------|-----------------|
| 404    | NOT_FOUND | Sale not found  |

---

### GET /api/invoices/:saleId/thermal

Get invoice data formatted for 80mm thermal receipt printing.

**Auth**: cashier+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| saleId    | string | Sale UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "header": {
      "business_name": "string",
      "address": "string",
      "phone": "string | null",
      "gstin": "string"
    },
    "invoice_number": "string",
    "date": "string",
    "cashier_name": "string",
    "items": [
      {
        "name": "string",
        "quantity": "integer",
        "unit_price": "number",
        "tax_amount": "number",
        "line_total": "number"
      }
    ],
    "subtotal": "number",
    "discount": "number",
    "tax_total": "number",
    "grand_total": "number",
    "tax_lines": [
      {
        "label": "string",    // e.g. "CGST @9%"
        "amount": "number"
      }
    ],
    "payments": [
      {
        "method": "string",
        "amount": "number",
        "change_given": "number | null"
      }
    ],
    "footer": "string | null"   // configurable footer text from tenant settings
  }
}
```

**Errors:**

| Status | Code      | Message         |
|--------|-----------|-----------------|
| 404    | NOT_FOUND | Sale not found  |

---

## Reports

### GET /api/reports/dashboard

Today's key business metrics.

**Auth**: manager+

**Response 200:**
```json
{
  "success": true,
  "data": {
    "date": "string",
    "total_sales": "number",
    "total_transactions": "integer",
    "average_ticket": "number",
    "total_refunds": "number",
    "net_sales": "number",
    "payment_breakdown": {
      "cash": "number",
      "upi": "number",
      "card": "number"
    },
    "top_products": [
      {
        "product_id": "string",
        "product_name": "string",
        "quantity_sold": "integer",
        "revenue": "number"
      }
    ],
    "top_categories": [
      {
        "category_id": "string",
        "category_name": "string",
        "revenue": "number"
      }
    ],
    "open_shifts": "integer",
    "low_stock_alerts": "integer"
  }
}
```

---

### GET /api/reports/sales

Sales report for a date range.

**Auth**: manager+

**Query Parameters:**

| Parameter  | Type   | Required | Description                      |
|------------|--------|----------|----------------------------------|
| from       | string | yes      | Start date (YYYY-MM-DD)          |
| to         | string | yes      | End date (YYYY-MM-DD, inclusive) |
| cashier_id | string | no       | Filter by cashier UUID           |
| group_by   | string | no       | `day`, `week`, `month` (default: `day`) |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "from": "string",
    "to": "string",
    "summary": {
      "total_sales": "number",
      "total_transactions": "integer",
      "average_ticket": "number",
      "total_refunds": "number",
      "net_sales": "number"
    },
    "grouped": [
      {
        "period": "string",           // e.g. "2026-05-14" or "2026-05"
        "total_sales": "number",
        "total_transactions": "integer",
        "total_refunds": "number"
      }
    ],
    "payment_breakdown": {
      "cash": "number",
      "upi": "number",
      "card": "number"
    }
  }
}
```

---

### GET /api/reports/products

Product performance report for a date range.

**Auth**: manager+

**Query Parameters:**

| Parameter   | Type   | Required | Description                    |
|-------------|--------|----------|--------------------------------|
| from        | string | yes      | Start date (YYYY-MM-DD)        |
| to          | string | yes      | End date (YYYY-MM-DD)          |
| category_id | string | no       | Filter by category UUID        |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "string",
      "product_name": "string",
      "sku": "string",
      "category_name": "string | null",
      "quantity_sold": "integer",
      "revenue": "number",
      "refunded_quantity": "integer",
      "refund_amount": "number",
      "net_revenue": "number",
      "gross_profit": "number"
    }
  ]
}
```

---

### GET /api/reports/tax

GST summary report in GSTR-1 compatible format.

**Auth**: owner+

**Query Parameters:**

| Parameter | Type   | Required | Description             |
|-----------|--------|----------|-------------------------|
| from      | string | yes      | Start date (YYYY-MM-DD) |
| to        | string | yes      | End date (YYYY-MM-DD)   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "from": "string",
    "to": "string",
    "gstin": "string",
    "summary": {
      "total_taxable_value": "number",
      "total_cgst": "number",
      "total_sgst": "number",
      "total_igst": "number",
      "total_tax": "number",
      "grand_total": "number"
    },
    "b2c_small": [               // B2C transactions below Rs. 2.5 lakh
      {
        "state_code": "string",
        "taxable_value": "number",
        "cgst": "number",
        "sgst": "number",
        "igst": "number"
      }
    ],
    "b2c_large": [               // B2C transactions above Rs. 2.5 lakh
      {
        "invoice_number": "string",
        "date": "string",
        "state_code": "string",
        "taxable_value": "number",
        "cgst": "number",
        "sgst": "number",
        "igst": "number"
      }
    ],
    "b2b": [                     // B2B transactions (buyer has GSTIN)
      {
        "buyer_gstin": "string",
        "buyer_name": "string",
        "invoice_number": "string",
        "date": "string",
        "taxable_value": "number",
        "cgst": "number",
        "sgst": "number",
        "igst": "number"
      }
    ],
    "hsn_summary": [
      {
        "hsn_code": "string",
        "quantity": "integer",
        "uqc": "string",          // unit quantity code, e.g. "NOS"
        "taxable_value": "number",
        "cgst": "number",
        "sgst": "number",
        "igst": "number"
      }
    ]
  }
}
```

---

### GET /api/reports/inventory

Inventory valuation report.

**Auth**: manager+

**Response 200:**
```json
{
  "success": true,
  "data": {
    "generated_at": "string",
    "total_sku_count": "integer",
    "total_units": "integer",
    "total_cost_value": "number",
    "total_selling_value": "number",
    "items": [
      {
        "product_id": "string",
        "product_name": "string",
        "sku": "string",
        "variant_name": "string | null",
        "stock_quantity": "integer",
        "cost_price": "number",
        "selling_price": "number",
        "cost_value": "number",
        "selling_value": "number"
      }
    ]
  }
}
```

---

### GET /api/reports/cashier

Cashier performance summary for a date range.

**Auth**: manager+

**Query Parameters:**

| Parameter  | Type   | Required | Description             |
|------------|--------|----------|-------------------------|
| from       | string | yes      | Start date (YYYY-MM-DD) |
| to         | string | yes      | End date (YYYY-MM-DD)   |
| cashier_id | string | no       | Specific cashier UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "cashier": {
        "id": "string",
        "name": "string"
      },
      "shift_count": "integer",
      "total_sales": "number",
      "total_transactions": "integer",
      "average_ticket": "number",
      "total_refunds": "number",
      "net_sales": "number",
      "cash_summary": {
        "total_opening_cash": "number",
        "total_closing_cash": "number",
        "total_expected_cash": "number",
        "total_discrepancy": "number"
      }
    }
  ]
}
```

---

### GET /api/reports/export/:type

Export a report as CSV or PDF.

**Auth**: manager+

**Path Parameters:**

| Parameter | Type   | Values                                           |
|-----------|--------|--------------------------------------------------|
| type      | string | `sales`, `products`, `inventory`, `cashier`, `tax` |

**Query Parameters:**

| Parameter | Type   | Required | Description                             |
|-----------|--------|----------|-----------------------------------------|
| format    | string | yes      | `csv` or `pdf`                          |
| from      | string | no       | Start date (required for date-range reports) |
| to        | string | no       | End date (required for date-range reports)   |

**Response 200:**

For `format=csv`: `Content-Type: text/csv; charset=utf-8`
For `format=pdf`: `Content-Type: application/pdf`
`Content-Disposition: attachment; filename="{type}-report-{from}-{to}.{format}"`

Binary file stream.

**Errors:**

| Status | Code             | Message                                     |
|--------|------------------|---------------------------------------------|
| 400    | VALIDATION_ERROR | format must be csv or pdf                   |
| 400    | VALIDATION_ERROR | from and to dates are required for this report |

---

## Users

### GET /api/users

List all users belonging to the tenant.

**Auth**: owner+

**Query Parameters:**

| Parameter | Type    | Description                       |
|-----------|---------|-----------------------------------|
| page      | integer | Page number (default: 1)          |
| limit     | integer | Items per page (default: 20)      |
| role      | string  | Filter by role: `owner`, `manager`, `cashier` |
| active    | boolean | Filter by active status (default: true) |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "phone": "string",
      "role": "owner | manager | cashier",
      "is_active": "boolean",
      "created_at": "string",
      "last_login_at": "string | null"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 8
  }
}
```

---

### POST /api/users

Create a new tenant user.

**Auth**: owner+

**Request Body:**
```json
{
  "name": "string",               // required
  "phone": "string",              // required — unique per tenant
  "password": "string",           // required — min 8 characters
  "role": "owner | manager | cashier" // required
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "role": "string",
    "is_active": true,
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                              |
|--------|------------------|--------------------------------------|
| 400    | VALIDATION_ERROR | name, phone, password, role required |
| 400    | VALIDATION_ERROR | password must be at least 8 characters |
| 400    | VALIDATION_ERROR | role must be owner, manager, or cashier |
| 409    | CONFLICT         | Phone number already registered      |

---

### PUT /api/users/:id

Update a tenant user's details or role.

**Auth**: owner+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| id        | string | User UUID   |

**Request Body:** All fields optional.
```json
{
  "name": "string",
  "phone": "string",
  "password": "string",           // if provided, changes the password
  "role": "owner | manager | cashier",
  "is_active": "boolean"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "role": "string",
    "is_active": "boolean",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                         |
|--------|------------------|---------------------------------|
| 404    | NOT_FOUND        | User not found                  |
| 409    | CONFLICT         | Phone number already in use     |
| 422    | UNPROCESSABLE    | Cannot deactivate your own account |

---

### DELETE /api/users/:id

Deactivate a tenant user (soft delete — sets `is_active: false`).

**Auth**: owner+

**Path Parameters:**

| Parameter | Type   | Description |
|-----------|--------|-------------|
| id        | string | User UUID   |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "message": "User deactivated successfully"
  }
}
```

**Errors:**

| Status | Code          | Message                              |
|--------|---------------|--------------------------------------|
| 404    | NOT_FOUND     | User not found                       |
| 422    | UNPROCESSABLE | Cannot deactivate your own account   |

---

## Settings

### GET /api/settings

Get all configurable settings for the tenant.

**Auth**: owner+

**Response 200:**
```json
{
  "success": true,
  "data": {
    "business": {
      "name": "string",
      "address": "string",
      "phone": "string | null",
      "email": "string | null",
      "gstin": "string",
      "state_code": "string",
      "financial_year_start": "string"  // ISO date, e.g. "2026-04-01"
    },
    "invoice": {
      "prefix": "string",               // e.g. "STORE01"
      "footer_text": "string | null",
      "show_logo": "boolean"
    },
    "pos": {
      "tax_inclusive_pricing": "boolean",
      "max_discount_percent": "number",   // discount threshold requiring manager approval
      "max_refund_amount": "number",      // refund threshold requiring manager approval
      "default_low_stock_threshold": "integer"
    },
    "locale": {
      "language": "string",             // e.g. "en"
      "currency": "string",             // e.g. "INR"
      "currency_symbol": "string"       // e.g. "₹"
    }
  }
}
```

---

### PUT /api/settings

Update tenant settings. Only provided fields are updated.

**Auth**: owner+

**Request Body:** All top-level keys and nested fields are optional — only provided values are changed.
```json
{
  "business": {
    "name": "string",
    "address": "string",
    "phone": "string | null",
    "email": "string | null",
    "gstin": "string",
    "state_code": "string"
  },
  "invoice": {
    "prefix": "string",
    "footer_text": "string | null",
    "show_logo": "boolean"
  },
  "pos": {
    "tax_inclusive_pricing": "boolean",
    "max_discount_percent": "number",
    "max_refund_amount": "number",
    "default_low_stock_threshold": "integer"
  },
  "locale": {
    "language": "string",
    "currency": "string",
    "currency_symbol": "string"
  }
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "message": "Settings updated successfully",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                          |
|--------|------------------|----------------------------------|
| 400    | VALIDATION_ERROR | gstin must be a valid GST number |
| 400    | VALIDATION_ERROR | state_code must be a 2-digit code|
