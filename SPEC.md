# POS System - Project Specification

> A modern, full-featured Point of Sale system built as a multi-tenant SaaS platform.
> Evolved from simple billing into a complete retail/business management operating system.

---

## Tech Stack (Aligned with Boutique-App)

### Monorepo Structure

```
pos-system/
├── packages/
│   ├── backend/            # Express + TypeScript (Port 4000 - Tenant API, Port 5001 - Admin API)
│   ├── frontend/           # React 18 + Vite (Tenant-facing POS terminal & dashboard)
│   ├── admin-frontend/     # React 18 + Vite (Platform admin panel)
│   └── kiosk-frontend/     # React 18 + Vite (Self-checkout kiosk mode) [Phase 3]
├── e2e/                    # Playwright E2E tests
├── docker-compose.yml
├── package.json            # NPM Workspaces
└── .github/workflows/      # CI/CD per package
```

### Backend

| Component        | Technology                                          |
| ---------------- | --------------------------------------------------- |
| Runtime          | Node.js >= 20                                       |
| Language         | TypeScript (strict mode, ES2022 target)             |
| Framework        | Express                                             |
| Database         | PostgreSQL 16                                       |
| Query Builder    | Kysely (type-safe queries with manual schema types) |
| Migrations       | Knex (raw SQL migrations)                           |
| Auth             | JWT (jsonwebtoken) + bcryptjs                       |
| File Uploads     | Multer (disk storage) + Sharp (image processing)    |
| API Docs         | Swagger (swagger-jsdoc + swagger-ui-express)        |
| Metrics          | prom-client (Prometheus-compatible)                 |
| Dev Server       | tsx (watch mode)                                    |
| Cache            | Redis [Phase 2]                                     |
| Queue            | RabbitMQ [Phase 3]                                  |

### Frontend (POS Terminal + Tenant Dashboard)

| Component        | Technology                              |
| ---------------- | --------------------------------------- |
| Framework        | React 18                                |
| Build Tool       | Vite 6                                  |
| Routing          | React Router 6                          |
| UI Framework     | Reactstrap (Bootstrap 5) + custom CSS   |
| Icons            | FontAwesome Free                        |
| State Management | React Context (theme, auth, cart)       |
| Linting          | ESLint 9 (flat config)                  |
| Language         | JavaScript/JSX                          |

### Admin Frontend (Platform Admin)

| Component        | Technology                                |
| ---------------- | ----------------------------------------- |
| Framework        | React 18                                  |
| Build Tool       | Vite 6                                    |
| UI Framework     | Reactstrap (shared CSS from frontend)     |
| RBAC             | Role-based route guards (admin, sales)    |

### DevOps & Infrastructure

| Component        | Technology                                        |
| ---------------- | ------------------------------------------------- |
| Containerization | Docker (multi-stage builds)                       |
| Orchestration    | Docker Compose (dev + production)                 |
| CI/CD            | GitHub Actions (per-package workflows)            |
| Registry         | GHCR (GitHub Container Registry)                  |
| Frontend Serving | Nginx (Alpine, SPA routing)                       |
| Monitoring       | Prometheus + Grafana                              |
| Versioning       | Auto-patch bump per package on merge to main      |
| Platforms        | linux/amd64 + linux/arm64                         |

### Architecture Patterns (Carried Forward)

- **Dual-API Pattern**: Separate Express apps on different ports (tenant vs admin)
- **Multi-tenant Isolation**: All data scoped by `tenantId` (was `boutiqueId`)
- **JWT Auth Tiers**: Tenant users (cashier/manager/owner) + Platform admins
- **RBAC**: Frontend route guards + backend middleware enforcement
- **Audit Logging**: Event tables for all critical actions
- **Prometheus Metrics**: RED pattern (Rate, Errors, Duration) + business metrics
- **Swagger-first API**: JSDoc annotations on route handlers
- **File Uploads**: Local disk (multer) + image optimization (sharp)
- **Public Sharing**: Token-based links (receipts, order tracking)

---

## Database Design Overview

### Core Tables (Phase 1)

```
Tenant                    # Business/store entity
TenantUser                # Staff (cashier, manager, owner)
AdminUser                 # Platform admin (admin, sales, support)
Product                   # Product catalog
ProductCategory           # Categories/subcategories (self-referencing)
ProductVariant            # Size, color, style variants per product
Inventory                 # Stock levels per product/variant
Customer                  # Customer profiles
Sale                      # Sale/transaction header
SaleItem                  # Line items per sale
Payment                   # Payment records (cash, UPI, card, wallet)
TaxConfig                 # GST/VAT tax configuration
Invoice                   # Generated invoices with GST details
TenantEvent               # Audit log
AdminEvent                # Admin audit log
```

### Extended Tables (Phase 2+)

```
Supplier                  # Supplier management
PurchaseOrder             # Purchase orders
PurchaseOrderItem         # PO line items
StockTransfer             # Inter-branch transfers
LoyaltyProgram            # Points/tier configuration
LoyaltyTransaction        # Points earned/redeemed
MembershipTier            # Bronze, Silver, Gold, etc.
Shift                     # Cashier shifts
ShiftClosing              # Daily closing reports
Branch                    # Multi-store branches
Refund                    # Returns/refunds/exchanges
Coupon                    # Discount coupons
```

---

## Phase 1 - MVP (Core POS)

> Goal: A functional POS system with billing, products, inventory, customers, GST invoices, and reports.

### 1.1 Authentication & Tenant Setup

- Tenant registration (business name, GST number, address)
- Tenant user login (phone + password) with JWT
- Role-based access: `owner`, `manager`, `cashier`
- Admin panel: create/manage tenants, platform admin users
- RBAC middleware on both frontend and backend
- Shift login: cashier opens/closes shift with cash count

### 1.2 Product & Inventory Management

- Product catalog CRUD (name, SKU, barcode, HSN/SAC code, price, cost price)
- Categories and subcategories (tree structure, self-referencing FK)
- Product variants (size, color, style) with independent pricing/stock
- Product image upload (multer + sharp for thumbnails)
- Stock tracking per product/variant
- Low stock alerts (configurable threshold per product)
- Inventory adjustment log (manual corrections with reason)
- Barcode generation (Code-128 / EAN-13)
- Fast product search (by barcode, SKU, name - indexed queries)

### 1.3 Sales & Billing

- Cart management (add/remove items, quantity, variant selection)
- Barcode scanner input (keyboard wedge - treat as text input)
- Price display with tax breakdown
- Discount application:
  - Flat amount discount (per item or on total)
  - Percentage discount (per item or on total)
  - Manager approval for discounts above threshold
- GST/tax calculations:
  - CGST + SGST (intra-state)
  - IGST (inter-state)
  - Tax rate from product's HSN/SAC code
  - Tax-inclusive and tax-exclusive pricing modes
- Multiple payment methods:
  - Cash (with change calculation)
  - UPI (QR code display)
  - Credit/Debit card (manual entry / terminal reference)
  - Split payments (partial cash + partial UPI, etc.)
- Hold & recall bills (park a sale, resume later)
- Sale completion: generate invoice, update inventory, record payment

### 1.4 Invoice Generation

- GST-compliant invoice with:
  - Seller GSTIN, address, state code
  - Buyer details (name, phone, GSTIN if B2B)
  - HSN/SAC codes per item
  - CGST/SGST/IGST breakup
  - Invoice number (auto-incrementing per tenant, per financial year)
- Thermal printer support (80mm receipt format)
- A4/A5 PDF invoice generation
- Invoice storage in database (reference + PDF blob/path)

### 1.5 Customer Management

- Customer profiles (name, phone, email, address, notes)
- Phone/name search (indexed)
- Link customer to sale (optional)
- Purchase history per customer
- Customer-wise sales summary
- Credit accounts (track outstanding balances)

### 1.6 Returns, Refunds & Exchanges

- Return against invoice (select items, quantity)
- Refund modes: cash, credit note, original payment method
- Exchange flow: return + new sale linked
- Manager approval for refunds above threshold
- Refund audit trail

### 1.7 Reporting & Analytics

- Dashboard with today's metrics:
  - Total sales, transaction count, average ticket size
  - Top products, category breakdown
  - Payment method split
- Daily/monthly/custom range sales reports
- Product performance report (quantity sold, revenue, margin)
- Category-wise sales breakdown
- Tax reports (GST summary for filing: GSTR-1 format data)
- Inventory valuation report (stock value at cost price)
- Cashier-wise sales summary
- Export to Excel (CSV) and PDF

### 1.8 Employee Management (Basic)

- Tenant user CRUD (name, phone, role)
- Role-based access control:
  - `owner`: Full access
  - `manager`: All except tenant settings, can approve refunds/discounts
  - `cashier`: Billing, customer lookup, own shift reports
- Cashier shift open/close with cash count
- Daily cashier closing report (sales, refunds, cash in drawer)
- Audit trail (who did what, when)

### Phase 1 API Routes

**Tenant API (Port 4000)**

```
POST   /api/auth/login                          # Phone + password login
POST   /api/auth/shift/open                     # Open cashier shift
POST   /api/auth/shift/close                    # Close shift with cash count

GET    /api/products                            # List (search, filter, paginate)
POST   /api/products                            # Create product
GET    /api/products/:id                        # Get product details
PUT    /api/products/:id                        # Update product
DELETE /api/products/:id                        # Soft delete
GET    /api/products/search?q=                  # Fast search (barcode/SKU/name)
POST   /api/products/:id/images                 # Upload product images

GET    /api/categories                          # List categories (tree)
POST   /api/categories                          # Create category
PUT    /api/categories/:id                      # Update
DELETE /api/categories/:id                      # Delete (if no products)

GET    /api/inventory                           # Stock levels
PUT    /api/inventory/:productId/adjust         # Manual adjustment
GET    /api/inventory/low-stock                 # Low stock alerts

GET    /api/customers                           # List/search
POST   /api/customers                           # Create
GET    /api/customers/:id                       # Details + purchase history
PUT    /api/customers/:id                       # Update

POST   /api/sales                               # Create sale (cart -> sale)
GET    /api/sales                               # List sales (date range, cashier)
GET    /api/sales/:id                           # Sale details
POST   /api/sales/:id/refund                    # Process refund/return

GET    /api/invoices/:saleId                    # Get invoice
GET    /api/invoices/:saleId/pdf                # Download PDF
GET    /api/invoices/:saleId/thermal            # Thermal receipt format

GET    /api/reports/dashboard                   # Today's metrics
GET    /api/reports/sales                       # Sales report (date range)
GET    /api/reports/products                    # Product performance
GET    /api/reports/tax                         # GST summary
GET    /api/reports/inventory                   # Inventory valuation
GET    /api/reports/cashier                     # Cashier summary
GET    /api/reports/export/:type                # Export CSV/PDF

GET    /api/users                               # List tenant users
POST   /api/users                               # Create user
PUT    /api/users/:id                           # Update user
DELETE /api/users/:id                           # Deactivate

GET    /api/settings                            # Tenant settings
PUT    /api/settings                            # Update settings

GET    /api/health                              # Health check
GET    /api/metrics                             # Prometheus metrics
GET    /api-docs                                # Swagger UI
```

**Admin API (Port 5001)**

```
POST   /api/admin/auth/login                    # Admin login
GET    /api/admin/tenants                       # List all tenants
POST   /api/admin/tenants                       # Create tenant
GET    /api/admin/tenants/:id                   # Tenant details
PUT    /api/admin/tenants/:id                   # Update tenant
GET    /api/admin/users                         # List admin users
POST   /api/admin/users                         # Create admin user
PUT    /api/admin/users/:id                     # Update admin user
GET    /api/admin/reports/overview              # Platform-wide metrics
```

### Phase 1 Database Migrations

```
001_create_tenants.ts
002_create_admin_users.ts
003_create_tenant_users.ts
004_create_categories.ts
005_create_products_and_variants.ts
006_create_inventory.ts
007_create_customers.ts
008_create_sales_and_items.ts
009_create_payments.ts
010_create_tax_config.ts
011_create_invoices.ts
012_create_refunds.ts
013_create_shifts.ts
014_create_event_logs.ts
```

### Phase 1 Frontend Pages

**POS Terminal (frontend)**

```
/login                  # Phone + password
/                       # Dashboard (today's metrics)
/pos                    # Billing screen (cart + product search + payment)
/products               # Product catalog list
/products/new           # Create product
/products/:id           # Edit product
/products/:id/variants  # Manage variants
/categories             # Category management
/inventory              # Stock levels + adjustments
/inventory/low-stock    # Low stock alerts
/customers              # Customer list + search
/customers/new          # Create customer
/customers/:id          # Customer details + history
/sales                  # Sales history
/sales/:id              # Sale details + invoice
/refunds                # Refund history
/reports                # Reports dashboard
/reports/sales          # Sales report
/reports/products       # Product report
/reports/tax            # Tax report
/reports/inventory      # Inventory report
/users                  # Staff management (owner/manager only)
/settings               # Tenant settings (owner only)
/profile                # Own profile
```

**Admin Panel (admin-frontend)**

```
/login                  # Admin login
/                       # Platform overview
/tenants                # Tenant list
/tenants/new            # Create tenant
/tenants/:id            # Tenant details
/users                  # Admin user management
```

---

## Phase 2 - Growth Features

> Goal: Multi-store, loyalty, supplier management, offline sync, mobile readiness.

### 2.1 Multi-Store / Branch Management

- Branch entity (name, address, GST details, tax region)
- Branch-level inventory (stock per branch)
- Stock transfers between branches (request -> approve -> ship -> receive)
- Branch-level reports (sales, inventory, cashier)
- Centralized dashboard (aggregate across branches)
- Branch-specific tax settings (state-wise GST rates)
- Owner can view all branches; manager scoped to their branch

### 2.2 Loyalty & Membership

- Loyalty program configuration (points per rupee spent, redemption rate)
- Membership tiers (Bronze, Silver, Gold, Platinum)
- Tier-based benefits (discount %, bonus points multiplier)
- Points earning on sale completion
- Points redemption as payment method
- Customer tier auto-upgrade based on spend thresholds
- Birthday/anniversary offers (auto-generated coupons)
- Loyalty dashboard (points balance, tier status, transaction history)

### 2.3 Supplier Management

- Supplier profiles (name, contact, GSTIN, payment terms)
- Purchase orders (create, send, receive, partial receive)
- PO status tracking (Draft, Sent, Partial, Received, Cancelled)
- Auto-stock update on PO receipt
- Supplier-wise purchase history
- Cost price tracking per supplier per product
- Reorder suggestions (based on low stock + lead time)

### 2.4 Coupon & Discount Engine

- Coupon CRUD (code, type, value, min cart, max discount, validity, usage limit)
- Coupon types: flat, percentage, buy-X-get-Y, category-specific
- Coupon validation at billing
- Usage tracking (per coupon, per customer)
- Auto-apply best discount logic

### 2.5 Offline Billing Mode

- PWA setup (service worker, manifest, cache strategy)
- IndexedDB for offline product catalog cache
- Offline sale creation (queue in IndexedDB)
- Auto-sync when online (background sync API)
- Conflict resolution (stock discrepancies on sync)
- Offline indicator in UI
- Last sync timestamp display

### 2.6 Enhanced Reporting

- Profit margin reports (revenue - cost)
- Customer retention metrics (repeat purchase rate, churn)
- Peak sales hours analysis (hourly heatmap)
- Branch comparison reports
- Inventory aging report (slow-moving stock)
- Sales trend charts (daily/weekly/monthly)
- Custom date range for all reports

### 2.7 Communication & Sharing

- SMS invoice delivery (via SMS gateway API)
- WhatsApp invoice sharing (WhatsApp Business API / wa.me deep link)
- Email invoice (SMTP integration)
- Digital receipt via public token link (like boutique-app's tracking links)

### 2.8 Redis Integration

- Session caching (reduce DB hits for auth verification)
- Product catalog cache (frequently accessed data)
- Real-time inventory cache (fast stock checks during billing)
- Rate limiting (login attempts, API abuse prevention)
- Cache invalidation on product/inventory updates

### Phase 2 New API Routes

```
# Branches
GET    /api/branches
POST   /api/branches
PUT    /api/branches/:id
GET    /api/branches/:id/inventory
POST   /api/branches/transfers

# Loyalty
GET    /api/loyalty/config
PUT    /api/loyalty/config
GET    /api/customers/:id/loyalty
POST   /api/loyalty/redeem

# Suppliers
GET    /api/suppliers
POST   /api/suppliers
GET    /api/suppliers/:id
POST   /api/purchase-orders
GET    /api/purchase-orders
PUT    /api/purchase-orders/:id/receive

# Coupons
GET    /api/coupons
POST   /api/coupons
POST   /api/coupons/validate
DELETE /api/coupons/:id

# Communication
POST   /api/invoices/:saleId/share/whatsapp
POST   /api/invoices/:saleId/share/sms
POST   /api/invoices/:saleId/share/email
GET    /api/receipt/:token              # Public receipt view
```

### Phase 2 New Migrations

```
015_create_branches.ts
016_create_branch_inventory.ts
017_create_stock_transfers.ts
018_create_loyalty_programs.ts
019_create_loyalty_transactions.ts
020_create_membership_tiers.ts
021_create_suppliers.ts
022_create_purchase_orders.ts
023_create_coupons.ts
024_create_coupon_usage.ts
025_create_receipt_links.ts
```

---

## Phase 3 - Advanced & Scale

> Goal: AI analytics, franchise features, SaaS billing, e-commerce integration, advanced hardware.

### 3.1 AI-Powered Analytics

- Sales forecasting (time-series prediction based on historical data)
- Demand prediction per product/category (seasonal, trend-based)
- Reorder quantity suggestions (based on lead time + predicted demand)
- Customer segmentation (RFM analysis: Recency, Frequency, Monetary)
- Recommendation engine (frequently bought together, cross-sell suggestions)
- Anomaly detection (unusual refund patterns, potential fraud flags)
- Dynamic pricing suggestions (demand-based, competitor-aware)

### 3.2 Franchise Management

- Franchise entity (group of branches under a franchisee)
- Franchise commission tracking (% of sales or fixed fee)
- Franchise-level dashboards and reports
- Centralized product catalog with franchise-specific pricing
- Franchise agreement tracking (start date, renewal, terms)
- Royalty calculation and reporting

### 3.3 SaaS Billing & Multi-Tenancy

- Subscription plans (Free trial, Basic, Pro, Enterprise)
- Per-terminal licensing option
- Usage-based billing (transaction count, storage)
- Stripe/Razorpay subscription integration
- Tenant isolation enforcement (row-level security)
- White-label branding (custom logo, colors, domain)
- API access tiers (rate limits per plan)
- Tenant onboarding wizard

### 3.4 E-commerce Integration

- Online + offline stock sync (unified inventory)
- Online order management (new orders, processing, shipped, delivered)
- Delivery tracking integration
- QR code ordering (scan to browse, add to cart)
- Website widget for product display
- Order notification (WebSocket for real-time POS alerts on new online orders)

### 3.5 Advanced Hardware Integration

- Barcode scanner (USB/Bluetooth - keyboard wedge mode)
- Thermal receipt printer (ESC/POS commands via local print service)
- Cash drawer (trigger open via printer command)
- Weight scale integration (serial/USB for weigh-and-price)
- Card terminal (integration via payment gateway SDK)
- Customer-facing display (second screen showing cart + total)
- QR code display (UPI payment QR on customer screen)

### 3.6 Self-Checkout Kiosk Mode

- Dedicated kiosk frontend (`packages/kiosk-frontend/`)
- Touch-optimized UI (large buttons, simple flow)
- Barcode scanning (camera-based or USB scanner)
- Self-payment (UPI QR, card terminal)
- Receipt options (print, SMS, email, WhatsApp)
- Kiosk session management (auto-reset after inactivity)

### 3.7 Kitchen Display System (Restaurant Mode)

- Order routing to kitchen display
- WebSocket-based real-time updates
- Order status: New -> Preparing -> Ready -> Served
- Multi-station support (drinks, food, desserts)
- Average preparation time tracking
- Priority ordering (dine-in vs takeaway vs delivery)

### 3.8 RabbitMQ Integration

- Event-driven architecture for:
  - Inventory sync across branches
  - Notification dispatch (SMS, email, WhatsApp)
  - Report generation (async, heavy queries)
  - E-commerce order processing
  - Audit log processing
- Dead letter queue for failed events
- Retry mechanism with exponential backoff

### 3.9 Advanced Security

- Two-factor authentication (OTP via SMS)
- Encrypted sensitive data at rest (card details, GSTIN)
- API rate limiting (Redis-backed)
- IP whitelisting for admin access
- Automated backup/restore (pg_dump scheduled)
- Fraud detection rules (unusual refund patterns, after-hours transactions)
- GDPR/data privacy compliance (data export, deletion requests)

### Phase 3 New API Routes

```
# AI Analytics
GET    /api/analytics/forecast
GET    /api/analytics/demand
GET    /api/analytics/segments
GET    /api/analytics/recommendations/:productId
GET    /api/analytics/anomalies

# Franchise
GET    /api/franchises
POST   /api/franchises
GET    /api/franchises/:id/reports
GET    /api/franchises/:id/commissions

# SaaS
GET    /api/subscription
POST   /api/subscription/upgrade
POST   /api/subscription/webhook         # Stripe/Razorpay webhook
GET    /api/subscription/invoices

# E-commerce
GET    /api/online-orders
PUT    /api/online-orders/:id/status
POST   /api/online-orders/sync-inventory
WebSocket /ws/orders                     # Real-time order notifications

# Kiosk
POST   /api/kiosk/session
POST   /api/kiosk/sale
GET    /api/kiosk/products

# KDS (Kitchen Display)
WebSocket /ws/kitchen
GET    /api/kitchen/orders
PUT    /api/kitchen/orders/:id/status
```

---

## India-Specific Features (Cross-Phase)

### GST Compliance (Phase 1)

- GSTIN validation and storage
- HSN/SAC code mapping per product
- Tax slab support (0%, 5%, 12%, 18%, 28%)
- CGST/SGST split (intra-state) vs IGST (inter-state)
- Tax-inclusive and tax-exclusive pricing
- GST invoice format (as per GST Act requirements)
- Invoice numbering: `<branch-code>/<FY>/<sequential>` format
- GSTR-1 data export (B2B, B2C large, B2C small breakup)

### UPI Payments (Phase 1)

- UPI QR code generation (static + dynamic)
- UPI deep link for mobile payments
- Payment confirmation (manual entry initially, auto-verify in Phase 2)
- UPI ID storage per tenant

### Thermal Printing (Phase 1)

- ESC/POS command generation
- 80mm and 58mm receipt formats
- Receipt template: header (business name, GST), items, tax breakup, totals, footer
- QR code on receipt (for digital copy / UPI payment)
- Print via browser (window.print with thermal CSS) initially
- Local print service (Node.js ESC/POS bridge) in Phase 2

### e-Invoicing (Phase 2)

- e-Invoice JSON generation (as per NIC format)
- IRN (Invoice Reference Number) generation
- QR code with signed invoice data
- Integration with NIC e-Invoice portal API
- e-Way bill generation for goods transport

### WhatsApp Integration (Phase 2)

- Invoice sharing via wa.me deep link (Phase 2a)
- WhatsApp Business API integration (Phase 2b)
- Automated messages: invoice, payment reminder, loyalty update
- Template messages (pre-approved by Meta)

### Regional Language Support (Phase 3)

- i18n framework (react-i18next)
- Languages: English, Hindi, Tamil, Telugu, Kannada, Marathi, Bengali, Gujarati
- Invoice in regional language
- UI language toggle
- RTL support for Urdu (if needed)

---

## Bonus Modules (Pluggable)

> Vertical-specific extensions that can be activated per tenant.

### Boutique / Tailoring POS

- Custom measurements per customer
- Order tracking (Cutting -> Stitching -> Trial -> Delivered)
- Design gallery + fabric management
- Trial date scheduling
- Tailor assignment and tracking

### Restaurant POS

- Table management (layout, status, merge/split)
- Menu with modifiers (extra cheese, no onion)
- Kitchen display system (KDS)
- Dine-in / Takeaway / Delivery modes
- Bill splitting (by item or equal)
- Waiter assignment

### Pharmacy POS

- Batch/expiry tracking (mandatory)
- Drug schedule classification
- Prescription linkage
- Near-expiry alerts
- Drug interaction warnings (basic)
- FSSAI/Drug license display on invoice

### Grocery POS

- Weight-based pricing
- Barcode generation for loose items
- Combo/bundle pricing
- Quick-add favorites
- Daily price updates (vegetables, fruits)

### Service Business POS

- Appointment booking
- Service catalog (instead of products)
- Duration-based pricing
- Stylist/technician assignment
- Membership packages (10 sessions, monthly unlimited)

### Repair Shop POS

- Job card creation (device, issue, estimated cost)
- Job status tracking (Received -> Diagnosing -> Repairing -> Ready)
- Parts inventory
- Warranty tracking
- Customer notification on status change

---

## Monetization Strategy

| Model                 | Description                                           |
| --------------------- | ----------------------------------------------------- |
| Subscription          | Monthly/yearly plans (Basic, Pro, Enterprise)         |
| Per-Terminal License   | Additional charge per billing terminal                |
| Transaction Fees      | Small % on payment gateway transactions               |
| White-Label           | Custom branding for resellers/franchise operators     |
| Support Packages      | Priority support, onboarding, training                |
| Marketplace           | Plugin/module marketplace (bonus modules above)       |
| Data Analytics        | Premium AI insights and forecasting (Phase 3)         |

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/pos_db
DB_SSL=false

# Auth
JWT_SECRET=<random-64-char-string>
JWT_EXPIRES_IN=24h
ADMIN_JWT_EXPIRES_IN=8h

# Server
PORT=4000
ADMIN_PORT=5001
API_CORS_ORIGIN=http://localhost:5173
ADMIN_CORS_ORIGIN=http://localhost:3001

# File Uploads
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760

# GST
DEFAULT_GST_STATE_CODE=29

# Redis (Phase 2)
REDIS_URL=redis://localhost:6379

# RabbitMQ (Phase 3)
RABBITMQ_URL=amqp://localhost:5672

# Payment Gateways (Phase 2)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
STRIPE_SECRET_KEY=

# SMS Gateway (Phase 2)
SMS_GATEWAY_API_KEY=
SMS_GATEWAY_SENDER_ID=

# WhatsApp (Phase 2)
WHATSAPP_API_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=

# e-Invoice (Phase 2)
EINVOICE_API_URL=
EINVOICE_USERNAME=
EINVOICE_PASSWORD=
EINVOICE_GSTIN=

# Frontend
VITE_API_URL=http://localhost:4000
VITE_ADMIN_API_URL=http://localhost:5001
VITE_BASE_PATH=/
```

---

## Docker Compose Services

```yaml
services:
  postgres:       # PostgreSQL 16
  redis:          # Redis 7 (Phase 2)
  rabbitmq:       # RabbitMQ 3 (Phase 3)
  backend:        # Node.js Express API
  frontend:       # Nginx serving React build
  admin-frontend: # Nginx serving admin React build
  migrate:        # One-shot migration runner
  prometheus:     # Metrics collection
  grafana:        # Dashboards
```

---

## CI/CD Pipelines (Per Package)

Each package gets its own GitHub Actions workflow (same pattern as boutique-app):

1. **Trigger**: Push to `main` on relevant path changes
2. **Version Bump**: Auto `npm version patch`
3. **Commit & Tag**: `chore: bump <package> version to X.Y.Z [skip ci]`
4. **GitHub Release**: Auto-generated release notes
5. **Docker Build**: Multi-platform (amd64 + arm64), push to GHCR
6. **Caching**: GitHub Actions cache for Docker layers

---

## Development Workflow

```bash
# Install dependencies
npm install

# Start all services
docker compose up postgres -d
npm run dev:backend        # Port 4000 (API) + 5001 (Admin API)
npm run dev:frontend       # Port 5173
npm run dev:admin          # Port 3001

# Run migrations
npm run migrate --workspace=packages/backend

# Run E2E tests
npm run test:e2e

# Build all
npm run build

# Docker (production)
docker compose up --build
```

---

## Summary

| Phase   | Timeline Target | Key Deliverables                                              |
| ------- | --------------- | ------------------------------------------------------------- |
| Phase 1 | MVP             | Billing, Products, Inventory, Customers, GST, Reports, RBAC  |
| Phase 2 | Growth          | Multi-store, Loyalty, Suppliers, Offline, Coupons, Redis      |
| Phase 3 | Scale           | AI Analytics, Franchise, SaaS, E-commerce, Kiosk, KDS, Queue |
