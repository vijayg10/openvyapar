# Admin API Contracts — Phase 2

**Base URL**: `http://localhost:5001/api/admin`
**Auth**: Admin JWT Bearer token

Phase 2 adds minimal changes to the admin API. Multi-branch and offline features are tenant-managed. The admin panel gains visibility into branch counts and offline sync health.

---

## Updated Endpoints

### GET /tenants
**Existing endpoint, updated response.** Now includes branch count.

**Response (200):**
```json
{
  "tenants": [
    {
      "id": "uuid",
      "business_name": "Sample Store",
      "gstin": "29AABCT1234L1ZP",
      "subscription_status": "active",
      "branch_count": 3,
      "created_at": "2026-05-14T10:00:00Z"
    }
  ]
}
```

### GET /tenants/:id
**Existing endpoint, updated response.** Now includes branch list and feature usage.

**Response (200):**
```json
{
  "id": "uuid",
  "business_name": "Sample Store",
  "gstin": "29AABCT1234L1ZP",
  "subscription_status": "active",
  "branches": [
    { "id": "uuid", "code": "BR01", "name": "Downtown Store", "is_active": true }
  ],
  "features": {
    "multi_branch": true,
    "offline_mode": true,
    "payment_gateway": "razorpay",
    "cloud_storage": true
  },
  "created_at": "2026-05-14T10:00:00Z"
}
```

### GET /reports/platform
**Existing endpoint, updated response.** Now includes branch and offline sync metrics.

**Response (200):**
```json
{
  "total_tenants": 50,
  "active_tenants": 45,
  "total_branches": 120,
  "total_transactions_today": 3200,
  "total_revenue_today": 2500000.00,
  "offline_sync_conflicts_today": 3,
  "payment_verifications_today": { "verified": 1800, "manual": 200, "failed": 15 }
}
```
