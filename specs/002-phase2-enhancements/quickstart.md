# Quickstart — Phase 2 Enhancements

Developer setup guide for Phase 2 features on top of the existing Phase 1 environment.

## Prerequisites

- Phase 1 environment running (see `specs/001-core-pos-system/quickstart.md`)
- Node.js >= 20, pnpm >= 8
- Docker + Docker Compose
- A Razorpay test account (for payment gateway features)
- A Cloudflare R2 account (for cloud storage features)

## New Environment Variables

Add to `packages/backend/.env`:

```env
# Cloudflare R2 (Cloud Storage)
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY=your_r2_access_key
R2_SECRET_KEY=your_r2_secret_key
R2_BUCKET_NAME=openvyapar-images
R2_PUBLIC_URL=https://your-r2-public-url.r2.dev

# Razorpay (Payment Gateway)
RAZORPAY_KEY_ID=rzp_test_xxxxx
RAZORPAY_KEY_SECRET=your_test_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

## Database Migrations

Run Phase 2 migrations (016–025):

```bash
cd packages/backend
pnpm knex migrate:latest
```

This will:
1. Create `branches` table
2. Add `branch_id` to `sales`, `shifts`, `inventory`, `inventory_adjustments`, `held_sales`
3. Create default "Main" branch for each existing tenant and backfill `branch_id`
4. Update unique constraints for branch scoping
5. Add `assigned_branch_id` to `tenant_users`
6. Update `invoices` for per-branch numbering
7. Create `stock_transfers` and `sync_conflicts` tables
8. Add cloud storage fields to `product_images`
9. Add payment verification fields to `payments`

## Print Agent Setup

```bash
cd packages/print-agent
pnpm install
pnpm dev   # starts on localhost:8899
```

To test without a physical printer, the print agent includes a virtual printer mode that logs ESC/POS output to console:

```bash
VIRTUAL_PRINTER=true pnpm dev
```

## Local Development

Start all services:

```bash
# From repo root
docker compose up -d          # PostgreSQL, MinIO (R2 mock)
pnpm --filter backend dev     # Backend API (ports 4000, 5001)
pnpm --filter frontend dev    # Tenant frontend (port 3000)
pnpm --filter print-agent dev # Print agent (port 8899)
```

## Docker Compose Updates

Phase 2 adds MinIO as a local S3-compatible mock for R2:

```yaml
# Added to docker-compose.yml
minio:
  image: minio/minio:latest
  ports:
    - "9000:9000"
    - "9001:9001"
  environment:
    MINIO_ROOT_USER: minioadmin
    MINIO_ROOT_PASSWORD: minioadmin
  command: server /data --console-address ":9001"
  volumes:
    - minio_data:/data
```

Access MinIO console at `http://localhost:9001` (minioadmin/minioadmin).

## Testing Offline Mode

1. Start the frontend with service worker enabled: `pnpm --filter frontend build && pnpm --filter frontend preview`
2. Open Chrome DevTools > Application > Service Workers
3. Check "Offline" to simulate network loss
4. Complete a sale — it should succeed with a temporary invoice number
5. Uncheck "Offline" — transactions should sync automatically

## Testing Payment Gateway

1. Set up a Razorpay test account at https://dashboard.razorpay.com
2. Configure webhook URL: `https://your-ngrok-url/webhooks/razorpay`
3. Use `ngrok http 4000` to expose your local backend for webhooks
4. Create a sale, select UPI payment — a test QR code will be displayed
5. In Razorpay test mode, simulate payment completion via the dashboard

## Running E2E Tests

```bash
cd e2e
pnpm test                          # all tests
pnpm test -- --grep "multi-branch" # branch management tests
pnpm test -- --grep "offline"      # offline mode tests
```
