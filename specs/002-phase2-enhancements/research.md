# Research: Phase 2 Enhancements

**Phase**: 0 — Pre-Design Research
**Branch**: `002-phase2-enhancements`
**Date**: 2026-05-14
**Status**: Complete

## Overview

This document records technology decisions for Phase 2 features: multi-branch support, offline POS, ESC/POS thermal printing, automatic payment verification, and cloud image storage. Each section builds on the Phase 1 stack (Express/TypeScript backend, React/Vite frontend, PostgreSQL, pnpm monorepo).

---

## 1. Offline POS Architecture

### Dexie.js for Local Data Persistence

**Decision**: Dexie.js is the IndexedDB wrapper for offline transaction storage, product catalog caching, and cart state persistence.

**Rationale**: Dexie.js provides `useLiveQuery()` — a React hook that reactively re-renders components when IndexedDB data changes. This eliminates manual subscription boilerplate and integrates naturally with React Context. The API is SQL-like and intuitive for developers familiar with relational databases. Bundle size (~50KB) is acceptable for a POS application where offline capability is critical.

**Alternatives Considered**:
- **idb (Jake Archibald)**: Lightweight (~3KB) Promise wrapper. Rejected because it lacks React hooks and requires manual subscription logic for reactive UI updates.
- **Raw IndexedDB**: Callback-based, steep learning curve, no framework integration. Rejected for DX reasons.

### Workbox for Service Worker Caching

**Decision**: Workbox manages service worker lifecycle, static asset precaching, and API response caching with configurable strategies.

**Rationale**: Workbox provides pre-built caching strategies (NetworkFirst for API calls, CacheFirst for images/static assets) with automatic versioning and cache expiration. It integrates with Vite via `workbox-build`. The modular architecture avoids bundling unused features.

**Caching Strategy**:
- `NetworkFirst` with 5s timeout for `/api/*` endpoints (falls back to cache when offline)
- `CacheFirst` with 30-day expiry for product images
- Precache app shell and static assets on service worker install

**Alternatives Considered**:
- **Manual Service Worker**: Full control but significantly more code to write and maintain. Rejected for the same reasons the constitution discourages reinventing existing solutions.

### Conflict Resolution: Last-Write-Wins with Audit Trail

**Decision**: Offline transactions are assigned a client timestamp and terminal ID. On sync, the server applies them chronologically. If inventory goes negative, the transaction still syncs but creates a SyncConflict record for manager review.

**Rationale**: Blocking sync on inventory conflicts would leave offline transactions permanently unsynced. In retail, the sale has already happened — the customer has the goods. Negative stock is a data quality issue, not a transactional failure. Manager review is the appropriate resolution.

**Key Packages**: `dexie`, `workbox-build`, `workbox-routing`, `workbox-strategies`, `workbox-precaching`, `workbox-window`

---

## 2. ESC/POS Thermal Printer Integration

### Local Print Agent (Node.js HTTP Service)

**Decision**: A lightweight Node.js HTTP server runs on each POS terminal machine, accepting print requests from the frontend and sending ESC/POS commands to connected printers (USB or network).

**Rationale**: Direct browser printing via WebUSB is unreliable — it requires explicit user permission per session, has inconsistent browser support, and cannot persist printer connections. A local print agent runs as a background service, manages printer connections, queues print jobs, and retries on failure. The frontend simply sends an HTTP POST to `localhost:8899/print`.

**Architecture**:
```
Frontend (localhost:3000) → HTTP POST → Print Agent (localhost:8899) → USB/Network Printer
```

**Alternatives Considered**:
- **WebUSB API**: Browser permission prompts disrupt cashier workflow. Permission persistence is unreliable across sessions. Rejected for production POS.
- **QZ Tray**: Mature Java bridge for browser-to-printer communication. Rejected due to Java runtime dependency on every terminal and licensing cost.
- **Cloud printing (PrintNode)**: Internet dependency makes it unsuitable for a POS that needs offline printing. Rejected.

### ESC/POS Command Generation

**Decision**: `escpos` npm package generates ESC/POS byte sequences for text, barcodes, QR codes, and formatting. Adapters (`escpos-usb`, `escpos-network`) handle device communication.

**Key Packages**: `escpos`, `escpos-usb`, `escpos-network`, `express` (for the agent), `cors`

**Gotchas**:
- USB printers on Linux need udev rules for non-root access
- Thermal printers typically support 1-byte encodings only — UTF-8 may need transcoding
- 80mm printers print at 203 DPI; images should be pre-resized to 576px width
- Paper width (58mm vs 80mm) must be configurable per terminal

---

## 3. UPI Payment Gateway Integration

### Razorpay as Primary Gateway

**Decision**: Razorpay is the primary payment gateway for UPI QR generation and automatic payment verification via webhooks.

**Rationale**: Razorpay offers instant account activation (critical for merchant onboarding), a well-maintained Node.js SDK with TypeScript types, dynamic UPI QR generation with pre-filled amounts, and 99.9% webhook delivery reliability. The SDK provides built-in webhook signature validation. UPI transaction fees are effectively 0% + GST for merchants.

**Integration Flow**:
1. Backend creates a Razorpay order with the sale amount
2. Razorpay returns a dynamic QR code (PNG/SVG) with the amount encoded
3. Customer scans QR with any UPI app and completes payment
4. Razorpay sends a webhook (`payment.captured`) to the backend
5. Backend validates the webhook signature, updates the sale status, and triggers receipt printing
6. Frontend polls as a backup if webhook is delayed (>10s)

**Webhook Security**: All webhooks are validated using HMAC-SHA256 signature verification with the Razorpay webhook secret. Invalid signatures are rejected with 401.

**Alternatives Considered**:
- **PhonePe Payment Gateway**: Strong in India but requires manual approval, slower activation. Retained as backup provider.
- **PayU / Cashfree**: Evaluated. Slightly higher fees and less mature Node.js SDKs compared to Razorpay.
- **Stripe**: Not applicable for the Indian market (limited UPI support, no domestic card network integration).

### Provider-Agnostic Abstraction

**Decision**: A `PaymentGateway` interface abstracts provider-specific logic (order creation, QR generation, webhook validation). Razorpay is the initial implementation. Swapping to PhonePe or Cashfree requires only implementing the interface.

**Key Packages**: `razorpay` (official SDK), `zod` (webhook payload validation)

**Gotchas**:
- UPI requires real-time connectivity — cannot be used offline
- Test mode webhooks require Razorpay sandbox configuration
- Webhook can arrive 5-10s late in rare cases — frontend polling is essential as backup
- Daily reconciliation report needed to catch orphaned orders

---

## 4. Cloud Storage for Product Images

### Cloudflare R2 with AWS SDK v3

**Decision**: Cloudflare R2 is the object storage service for product images. The `@aws-sdk/client-s3` package communicates with R2 via its S3-compatible API. Images are served via Cloudflare's built-in CDN (Argo network).

**Rationale**: R2 eliminates egress bandwidth fees, which is the dominant cost driver for image-heavy applications. For Indian retail stores with fluctuating bandwidth usage, zero egress fees significantly reduce operational costs. R2 is S3-compatible, so the AWS SDK works unchanged — no vendor lock-in. Cloudflare's Argo CDN is integrated and delivers fast image loading across India.

**Upload Flow**:
1. Frontend requests a presigned PUT URL from the backend
2. Backend generates a presigned URL via `@aws-sdk/s3-request-presigner` (valid 1 hour)
3. Frontend uploads the image directly to R2 (no server bandwidth overhead)
4. Backend processes the image (resize, thumbnail via Sharp) asynchronously
5. Database stores the CDN URL for the product image

**Image Variants**: Thumbnails (200px width) are generated server-side using Sharp during upload processing. Both original and thumbnail URLs are stored in the database.

**Alternatives Considered**:
- **AWS S3 + CloudFront**: Mature and scalable but egress fees ($0.085/GB) are expensive for image-heavy retail applications. Rejected for cost reasons.
- **MinIO (self-hosted)**: Viable for strict on-premise requirements but adds operational overhead (backup, replication, SSL, CDN). Rejected unless a zero-cloud policy exists.
- **Local filesystem (Phase 1 continuation)**: Does not scale for multi-branch deployments. Rejected.

**Migration Strategy**: A one-time migration script reads all local images from the `uploads/` directory, uploads them to R2, updates database URLs, and archives local files. The script is idempotent and safe to re-run.

**Key Packages**: `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `sharp` (image processing)

**Gotchas**:
- R2 bucket CORS must be configured to allow browser uploads from the frontend domain
- Presigned URLs expire — implement refresh logic for slow uploads
- Tenant isolation via directory prefix: `tenants/<tenant_id>/products/<product_id>/`
- Orphaned image cleanup needed when products are deleted

---

## 5. Multi-Branch Data Model

### Branch Table and FK Additions

**Decision**: A new `branches` table is created with one-to-many relationship from `tenants`. Seven existing tables receive a `branch_id` foreign key: `shifts`, `sales`, `inventory`, `inventory_adjustments`, `held_sales`, `tenant_users` (as `assigned_branch_id`), and `invoices`.

**Tables that remain branch-agnostic** (tenant-wide shared data):
- `products`, `product_categories`, `product_variants`, `product_images` — Central catalog shared across branches
- `customers` — Shared customer base across branches
- `tax_configs` — Tenant-wide tax rates (branch-specific overrides via optional `branch_id`)
- `payments`, `refund_items` — Associated via sale's branch

### Stock Transfers

**Decision**: Per the spec clarification, stock transfers are instant (no receiving confirmation). A `stock_transfers` table records transfer history for audit purposes. On creation, inventory is decremented at the source branch and incremented at the destination branch within a single database transaction.

### Invoice Numbering: Per-Branch Sequences

**Decision**: Per the spec clarification, each branch has its own invoice number sequence. The `invoices` table's unique constraint changes from `(tenant_id, financial_year, sequence_number)` to `(tenant_id, branch_id, financial_year, sequence_number)`. Invoice format: `<branch_code>/<financial_year>/<sequence>` (e.g., `BR01/2026-27/0001`).

### Phase 1 Migration Strategy

For existing tenants upgrading from Phase 1:
1. Create a default "Main Branch" for each tenant
2. Backfill `branch_id` on all existing records with the default branch ID
3. Set all existing users' `assigned_branch_id` to the default branch (except owners)
4. No data loss — single-store tenants continue to operate identically

---

## 6. Regional Language Support

### Translation Strategy

**Decision**: Create one JSON translation file per namespace per locale, following the Phase 1 convention. Target languages: Hindi (hi), Tamil (ta), Telugu (te), Kannada (kn), Marathi (mr), Bengali (bn), Gujarati (gu). English (en) remains the default and fallback.

**Rationale**: Phase 1 established the i18n infrastructure with react-i18next, namespaced translation keys, and English translation files. Adding languages requires only creating translation JSON files and wiring up the language selector — no architectural changes. The constitution mandates that adding a new language requires only adding a translation file with no code changes.

### Translation File Organization

**Decision**: Translation files follow the existing Phase 1 namespace pattern. Each language gets a complete set of namespace files matching the English originals.

**Structure**:
```
packages/frontend/src/i18n/
├── en/                    # Existing Phase 1
│   ├── common.json
│   ├── checkout.json
│   ├── inventory.json
│   ├── customers.json
│   ├── reports.json
│   └── settings.json
├── hi/                    # NEW: Hindi
│   ├── common.json
│   ├── checkout.json
│   └── ...
├── ta/                    # NEW: Tamil
├── te/                    # NEW: Telugu
├── kn/                    # NEW: Kannada
├── mr/                    # NEW: Marathi
├── bn/                    # NEW: Bengali
└── gu/                    # NEW: Gujarati
```

### User and Tenant Language Preferences

**Decision**: Language preference is stored at two levels: tenant default (in `tenants.settings.default_language`) and user override (in `tenant_users.language_preference`). The frontend resolves: user preference > tenant default > English fallback.

**Rationale**: A store owner sets the default language for the business. Individual staff who speak a different language can override for their own session. This matches the multi-lingual reality of Indian retail where a store in Karnataka may have staff who prefer Hindi or English.

### Invoice Language Rendering

**Decision**: Invoices (PDF and thermal receipt) are generated in the tenant's default language. The backend loads the appropriate translation namespace when building invoice content. PDF generation via PDFKit supports Unicode natively. Thermal printer receipts in non-Latin scripts use image-mode printing when the printer hardware doesn't support the character set.

**Alternatives Considered**:
- **Customer's preferred language on invoice**: Rejected for Phase 2. Would require per-customer language preference and complicate invoice generation. Deferred to a future phase.
- **Browser language auto-detection**: Rejected. POS terminals are shared devices — the logged-in user's preference should take precedence over browser locale.

### Locale-Aware Formatting

**Decision**: Date, number, and currency formatting uses the `Intl` API (built into modern browsers and Node.js) with locale codes matching the selected language. Indian numbering system (lakhs/crores) is used for `hi`, `mr`, `bn`, `gu`, `kn`, `te`, `ta` locales.

**Key Details**:
- `Intl.NumberFormat('hi-IN', { style: 'currency', currency: 'INR' })` → `₹1,23,456.00`
- `Intl.DateTimeFormat('ta-IN')` → Tamil date format
- Already supported by react-i18next's formatting plugin

### RTL Support

**Decision**: RTL layout support for Urdu is deferred. All 8 target languages use LTR scripts. The constitution requires accounting for RTL if RTL languages are targeted — this is noted but not implemented in Phase 2.

**Key Packages**: No new packages needed. `react-i18next` and `i18next` (Phase 1 dependencies) handle everything. `Intl` API is native.

---

## 7. Print Agent Package

### New Package: `packages/print-agent`

**Decision**: The local print agent lives as a fourth package in the monorepo. It is a standalone Express server that runs independently on POS terminal machines.

**Rationale**: The print agent is deployed separately from the main backend — it runs on the POS terminal's local machine, not the central server. Placing it in the monorepo allows sharing TypeScript types for receipt payloads and common utilities.

**Structure**:
```
packages/print-agent/
├── src/
│   ├── server.ts         # HTTP server (port 8899)
│   ├── printer.ts        # ESC/POS command builder
│   ├── discovery.ts      # Printer detection (USB/network)
│   └── queue.ts          # Print job queue with retry
├── package.json
└── tsconfig.json
```
