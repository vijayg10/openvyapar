# Admin API Contracts

**Base URL**: `http://localhost:5001`
**API Prefix**: `/api/admin`
**Phase**: 1 MVP
**Audience**: Platform administrators only — not accessible to tenant users.

---

## Common Conventions

### Authentication

All protected admin endpoints require a JWT bearer token issued by the admin login endpoint:

```
Authorization: Bearer <admin_jwt_token>
```

Admin JWTs are separate from tenant JWTs and carry an admin role claim.

### Admin Role Hierarchy

| Role    | Capabilities                                                      |
|---------|-------------------------------------------------------------------|
| support | Read-only access to tenant details                               |
| sales   | support + create tenants                                         |
| admin   | Full access — all read/write operations including admin user management |

In endpoint descriptions:
- `admin+` = admin, sales, or support (any authenticated admin)
- `admin only` = admin role exclusively

### Response Envelope

**Success:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 50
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

### Pagination (all list endpoints)

| Parameter | Type    | Default    | Description                     |
|-----------|---------|------------|---------------------------------|
| page      | integer | 1          | Page number (1-indexed)         |
| limit     | integer | 20         | Items per page (max 100)        |
| sort      | string  | created_at | Field to sort by                |
| order     | string  | desc       | Sort direction: `asc` or `desc` |

### Common Error Codes

| HTTP Status | Code              | When                                        |
|-------------|-------------------|---------------------------------------------|
| 400         | VALIDATION_ERROR  | Request body or query params fail validation|
| 401         | UNAUTHORIZED      | Missing or invalid admin JWT                |
| 403         | FORBIDDEN         | Admin role insufficient for this endpoint   |
| 404         | NOT_FOUND         | Resource does not exist                     |
| 409         | CONFLICT          | Unique constraint violation                 |
| 422         | UNPROCESSABLE     | Business rule violation                     |
| 500         | INTERNAL_ERROR    | Unexpected server error                     |

---

## Auth

### POST /api/admin/auth/login

Authenticate a platform administrator using email and password.

**Auth**: public

**Request Body:**
```json
{
  "email": "string",      // required — admin account email
  "password": "string"    // required — plaintext over HTTPS
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "token": "string",              // Admin JWT bearer token
    "expires_at": "string",         // ISO 8601 datetime
    "admin": {
      "id": "string",               // UUID
      "name": "string",
      "email": "string",
      "role": "admin | sales | support"
    }
  }
}
```

**Errors:**

| Status | Code               | Message                           |
|--------|--------------------|-----------------------------------|
| 400    | VALIDATION_ERROR   | email and password are required   |
| 401    | INVALID_CREDENTIALS| Invalid email or password         |
| 403    | ACCOUNT_INACTIVE   | Admin account has been deactivated|

---

## Tenants

### GET /api/admin/tenants

List all tenants registered on the platform with search and pagination.

**Auth**: admin+

**Query Parameters:**

| Parameter | Type    | Description                                              |
|-----------|---------|----------------------------------------------------------|
| page      | integer | Page number (default: 1)                                 |
| limit     | integer | Items per page (default: 20, max: 100)                   |
| sort      | string  | Sort field: `name`, `created_at`, `status`              |
| order     | string  | `asc` or `desc` (default: `desc`)                       |
| search    | string  | Search by business name, GSTIN, or owner phone/email    |
| status    | string  | Filter by status: `active`, `suspended`, `inactive`     |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "gstin": "string",
      "state_code": "string",
      "status": "active | suspended | inactive",
      "owner": {
        "name": "string",
        "phone": "string"
      },
      "stats": {
        "total_users": "integer",
        "total_sales": "number",
        "total_transactions": "integer",
        "last_sale_at": "string | null"
      },
      "created_at": "string",
      "suspended_at": "string | null"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 85
  }
}
```

---

### POST /api/admin/tenants

Create a new tenant account and its initial owner user.

**Auth**: admin+ (sales and admin roles can create tenants)

**Request Body:**
```json
{
  "business": {
    "name": "string",               // required — tenant business name
    "address": "string",            // required
    "gstin": "string",              // required — valid 15-character Indian GSTIN
    "state_code": "string",         // required — 2-digit GST state code
    "phone": "string | null",       // optional — business contact phone
    "email": "string | null"        // optional — business contact email
  },
  "owner": {
    "name": "string",               // required — owner's full name
    "phone": "string",              // required — owner's phone (login credential)
    "password": "string"            // required — min 8 characters
  },
  "settings": {
    "tax_inclusive_pricing": "boolean",   // optional — default: false
    "invoice_prefix": "string | null"     // optional — e.g. "STORE01"; auto-generated if null
  }
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "tenant": {
      "id": "string",
      "name": "string",
      "gstin": "string",
      "state_code": "string",
      "status": "active",
      "created_at": "string"
    },
    "owner": {
      "id": "string",
      "name": "string",
      "phone": "string",
      "role": "owner"
    },
    "tenant_api_base": "string"     // URL for the tenant to access their POS API
  }
}
```

**Errors:**

| Status | Code             | Message                                          |
|--------|------------------|--------------------------------------------------|
| 400    | VALIDATION_ERROR | business.name, business.address, business.gstin, business.state_code, owner.name, owner.phone, owner.password are required |
| 400    | VALIDATION_ERROR | gstin must be a valid 15-character GSTIN         |
| 400    | VALIDATION_ERROR | owner.password must be at least 8 characters     |
| 409    | CONFLICT         | A tenant with this GSTIN already exists          |
| 409    | CONFLICT         | Owner phone number already registered            |

---

### GET /api/admin/tenants/:id

Get detailed information about a specific tenant including usage statistics.

**Auth**: admin+

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Tenant UUID  |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "gstin": "string",
    "state_code": "string",
    "address": "string",
    "phone": "string | null",
    "email": "string | null",
    "status": "active | suspended | inactive",
    "suspended_at": "string | null",
    "suspension_reason": "string | null",
    "settings": {
      "tax_inclusive_pricing": "boolean",
      "invoice_prefix": "string",
      "max_discount_percent": "number",
      "max_refund_amount": "number"
    },
    "users": [
      {
        "id": "string",
        "name": "string",
        "phone": "string",
        "role": "owner | manager | cashier",
        "is_active": "boolean",
        "last_login_at": "string | null"
      }
    ],
    "stats": {
      "total_users": "integer",
      "total_products": "integer",
      "total_customers": "integer",
      "total_transactions": "integer",
      "total_sales_value": "number",
      "total_refunds_value": "number",
      "net_sales_value": "number",
      "last_sale_at": "string | null",
      "last_login_at": "string | null"
    },
    "created_at": "string",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code      | Message            |
|--------|-----------|--------------------|
| 404    | NOT_FOUND | Tenant not found   |

---

### PUT /api/admin/tenants/:id

Update tenant details or change tenant status (active/suspended).

**Auth**: admin+ (support role is read-only — 403 if support attempts this)

**Path Parameters:**

| Parameter | Type   | Description  |
|-----------|--------|--------------|
| id        | string | Tenant UUID  |

**Request Body:** All fields optional — only provided fields are updated.
```json
{
  "business": {
    "name": "string",
    "address": "string",
    "gstin": "string",
    "state_code": "string",
    "phone": "string | null",
    "email": "string | null"
  },
  "status": "active | suspended | inactive",  // change tenant status
  "suspension_reason": "string | null"         // required when status is set to "suspended"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "status": "string",
    "suspended_at": "string | null",
    "suspension_reason": "string | null",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                                  |
|--------|------------------|----------------------------------------------------------|
| 400    | VALIDATION_ERROR | gstin must be a valid 15-character GSTIN                 |
| 400    | VALIDATION_ERROR | suspension_reason is required when suspending a tenant   |
| 403    | FORBIDDEN        | Support role cannot modify tenants                       |
| 404    | NOT_FOUND        | Tenant not found                                         |

---

## Admin Users

### GET /api/admin/users

List all platform admin users.

**Auth**: admin only

**Query Parameters:**

| Parameter | Type    | Description                                            |
|-----------|---------|--------------------------------------------------------|
| page      | integer | Page number (default: 1)                               |
| limit     | integer | Items per page (default: 20)                           |
| role      | string  | Filter by role: `admin`, `sales`, `support`            |
| active    | boolean | Filter by active status (default: true)                |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "name": "string",
      "email": "string",
      "role": "admin | sales | support",
      "is_active": "boolean",
      "created_at": "string",
      "last_login_at": "string | null"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5
  }
}
```

---

### POST /api/admin/users

Create a new platform admin user.

**Auth**: admin only

**Request Body:**
```json
{
  "name": "string",               // required
  "email": "string",              // required — unique across admin users
  "password": "string",           // required — min 8 characters
  "role": "admin | sales | support" // required
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "string",
    "name": "string",
    "email": "string",
    "role": "string",
    "is_active": true,
    "created_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                     |
|--------|------------------|---------------------------------------------|
| 400    | VALIDATION_ERROR | name, email, password, and role are required|
| 400    | VALIDATION_ERROR | password must be at least 8 characters      |
| 400    | VALIDATION_ERROR | role must be admin, sales, or support       |
| 400    | VALIDATION_ERROR | email must be a valid email address         |
| 409    | CONFLICT         | Email address already registered            |

---

### PUT /api/admin/users/:id

Update an admin user's details, role, or active status.

**Auth**: admin only

**Path Parameters:**

| Parameter | Type   | Description      |
|-----------|--------|------------------|
| id        | string | Admin user UUID  |

**Request Body:** All fields optional.
```json
{
  "name": "string",
  "email": "string",
  "password": "string",             // if provided, changes the password
  "role": "admin | sales | support",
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
    "email": "string",
    "role": "string",
    "is_active": "boolean",
    "updated_at": "string"
  }
}
```

**Errors:**

| Status | Code             | Message                                |
|--------|------------------|----------------------------------------|
| 400    | VALIDATION_ERROR | email must be a valid email address    |
| 400    | VALIDATION_ERROR | password must be at least 8 characters |
| 403    | FORBIDDEN        | Cannot modify a higher-privileged account |
| 404    | NOT_FOUND        | Admin user not found                   |
| 409    | CONFLICT         | Email address already in use           |
| 422    | UNPROCESSABLE    | Cannot deactivate your own account     |

---

## Reports

### GET /api/admin/reports/overview

Platform-wide aggregate metrics across all tenants.

**Auth**: admin+

**Query Parameters:**

| Parameter | Type   | Required | Description                                |
|-----------|--------|----------|--------------------------------------------|
| from      | string | no       | Start date (YYYY-MM-DD, default: 30 days ago) |
| to        | string | no       | End date (YYYY-MM-DD, default: today)      |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "generated_at": "string",
    "period": {
      "from": "string",
      "to": "string"
    },
    "tenants": {
      "total": "integer",
      "active": "integer",
      "suspended": "integer",
      "new_this_period": "integer"
    },
    "transactions": {
      "total_count": "integer",
      "total_sales_value": "number",
      "total_refunds_value": "number",
      "net_sales_value": "number",
      "average_ticket_size": "number"
    },
    "activity": {
      "active_tenants_this_period": "integer",   // tenants with at least one sale in period
      "daily_breakdown": [
        {
          "date": "string",
          "transaction_count": "integer",
          "sales_value": "number",
          "active_tenants": "integer"
        }
      ]
    },
    "top_tenants": [
      {
        "tenant_id": "string",
        "tenant_name": "string",
        "transaction_count": "integer",
        "sales_value": "number"
      }
    ]
  }
}
```
