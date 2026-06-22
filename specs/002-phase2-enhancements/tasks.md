# Tasks: Phase 2 Enhancements

**Input**: Design documents from `/specs/002-phase2-enhancements/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Not explicitly requested. Test tasks are omitted. Constitution mandates E2E tests via Playwright MCP — those are included in the Polish phase.

**Organization**: Tasks grouped by user story. Each story is independently implementable and testable after the Foundational phase completes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Backend**: `packages/backend/src/`
- **Frontend**: `packages/frontend/src/`
- **Admin Frontend**: `packages/admin-frontend/src/`
- **Print Agent**: `packages/print-agent/src/`
- **Migrations**: `packages/backend/migrations/`
- **E2E Tests**: `e2e/tests/`

---

## Phase 1: Setup

**Purpose**: New package initialization and dependency installation for Phase 2

- [x] T001 Add Phase 2 backend dependencies (`razorpay`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) to `packages/backend/package.json`
- [x] T002 [P] Add Phase 2 frontend dependencies (`dexie`, `workbox-window`) to `packages/frontend/package.json`
- [x] T003 [P] Create `packages/print-agent/` package with `package.json`, `tsconfig.json`, and dependencies (`escpos`, `escpos-usb`, `escpos-network`, `express`, `cors`)
- [x] T004 [P] Register `print-agent` in `pnpm-workspace.yaml`
- [x] T005 [P] Add Phase 2 environment variables to `packages/backend/.env.example` (R2_ACCOUNT_ID, R2_ACCESS_KEY, R2_SECRET_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET)
- [x] T006 [P] Add MinIO service to `docker-compose.yml` for local S3-compatible storage mock (port 9000/9001)
- [x] T007 [P] Add Vite plugin for Workbox service worker generation in `packages/frontend/vite.config.ts`
- [x] T008 Run `pnpm install` from repo root to install all new dependencies

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database migrations and core middleware that ALL user stories depend on

**CRITICAL**: No user story work can begin until this phase is complete

- [x] T009 Create migration `016_create_branches.sql` — branches table with id, tenant_id, code, name, address, phone, email, state_code, manager_id, is_active in `packages/backend/migrations/`
- [x] T010 Create migration `017_add_branch_id_to_tables.sql` — add nullable branch_id column to: sales, shifts, inventory, inventory_adjustments, held_sales in `packages/backend/migrations/`
- [x] T011 Create migration `018_backfill_default_branch.sql` — for each tenant: insert default "Main" branch, backfill branch_id on all existing rows in sales, shifts, inventory, inventory_adjustments, held_sales in `packages/backend/migrations/`
- [x] T012 Create migration `019_add_branch_constraints.sql` — set branch_id NOT NULL, drop old unique constraints, add new branch-scoped unique constraints on inventory and shifts in `packages/backend/migrations/`
- [x] T013 Create migration `020_update_tenant_users.sql` — add assigned_branch_id FK to tenant_users, backfill non-owner users to default branch in `packages/backend/migrations/`
- [x] T014 Create migration `021_update_invoices.sql` — add branch_id and branch_code to invoices, update unique constraint to (tenant_id, branch_id, financial_year, sequence_number) in `packages/backend/migrations/`
- [x] T015 Update Kysely table type definitions to include branch_id on modified tables and new Branch type in `packages/backend/src/models/`
- [x] T016 Create branch-access middleware that validates the authenticated user has access to the requested branch_id (owner=all, manager/cashier=assigned branch only) in `packages/backend/src/middleware/branch-access.ts`
- [x] T017 Update auth middleware to include branchId (from assigned_branch_id or request param) in the request context in `packages/backend/src/middleware/auth.ts`
- [x] T018 [P] Add R2/S3 configuration (endpoint, credentials, bucket) to `packages/backend/src/config/`
- [x] T019 [P] Add Razorpay configuration (key_id, key_secret, webhook_secret) to `packages/backend/src/config/`
- [x] T020 Update seed data to create a default branch for the sample tenant and assign users to it in `packages/backend/seeds/`

**Checkpoint**: Foundation ready — all tables migrated, branch middleware active, configs loaded. User story implementation can begin.

---

## Phase 3: User Story 1 — Multi-Branch Store Management (Priority: P1) MVP

**Goal**: Tenants can create and manage multiple branches with independent inventory, staff assignments, and per-branch sales/reporting. Inter-branch stock transfers are instant.

**Independent Test**: Create a tenant with 2 branches, assign staff, make sales at both, transfer stock, verify consolidated and per-branch reports.

### Implementation for User Story 1

- [x] T021 [P] [US1] Create branch Zod validation schemas (create, update, assign-manager, deactivate) in `packages/backend/src/validators/branch.validator.ts`
- [x] T022 [P] [US1] Create stock-transfer Zod validation schemas (create, list query params) in `packages/backend/src/validators/stock-transfer.validator.ts`
- [x] T023 [US1] Implement BranchService with create, list, getById, update, assignManager, deactivate methods in `packages/backend/src/services/branch.service.ts`
- [x] T024 [US1] Create migration `022_create_stock_transfers.sql` — stock_transfers table with from_branch_id, to_branch_id, product_id, variant_id, quantity, transferred_by, reason in `packages/backend/migrations/`
- [x] T025 [US1] Implement StockTransferService with create (atomic: decrement source + increment destination in single transaction), list, getById methods in `packages/backend/src/services/stock-transfer.service.ts`
- [x] T026 [US1] Create branch routes (POST, GET, GET/:id, PUT/:id, PUT/:id/assign-manager, PUT/:id/deactivate) in `packages/backend/src/routes/tenant/branches.routes.ts`
- [x] T027 [US1] Create stock-transfer routes (POST, GET, GET/:id) in `packages/backend/src/routes/tenant/stock-transfers.routes.ts`
- [x] T028 [US1] Register branch and stock-transfer routes in tenant app in `packages/backend/src/tenant-app.ts`
- [x] T029 [US1] Update InventoryService to require branch_id parameter on all queries (list, getLowStock, adjust) in `packages/backend/src/services/inventory.service.ts`
- [x] T030 [US1] Update SaleService to require branch_id on sale creation and include branch_id in all sale queries in `packages/backend/src/services/sale.service.ts`
- [x] T031 [US1] Update InvoiceService to generate per-branch invoice numbers (format: branch_code/FY/sequence) and update sequence query to scope by branch_id in `packages/backend/src/services/invoice.service.ts`
- [x] T032 [US1] Update ShiftService to require branch_id on shift open and scope shift queries by branch in `packages/backend/src/services/shift.service.ts`
- [x] T033 [US1] Update ReportService to accept branch_id parameter on dashboard, sales, products, tax, inventory, and cashier reports. Add consolidated mode (branch_id=all) for owners in `packages/backend/src/services/report.service.ts`
- [x] T034 [US1] Update HeldSaleService to scope by branch_id in `packages/backend/src/services/held-sale.service.ts`
- [x] T035 [US1] Update all existing tenant route handlers to pass branch_id from request context to service calls in `packages/backend/src/routes/tenant/`
- [x] T036 [US1] Update TenantUserService to support assigned_branch_id on create and update in `packages/backend/src/services/tenant-user.service.ts`
- [x] T037 [P] [US1] Create BranchContext (active branch state, branch switcher logic) in `packages/frontend/src/context/BranchContext.tsx`
- [x] T038 [P] [US1] Create BranchSelector component (dropdown in nav for owners to switch branches) in `packages/frontend/src/components/BranchSelector.tsx`
- [x] T039 [US1] Integrate BranchSelector into the navigation layout — owners see branch dropdown, managers/cashiers see their assigned branch name in `packages/frontend/src/components/Layout.tsx` or equivalent
- [x] T040 [US1] Update all frontend API service functions to include branch_id parameter from BranchContext in `packages/frontend/src/services/`
- [x] T041 [P] [US1] Create BranchListPage (list branches with status, manager name, actions) in `packages/frontend/src/pages/BranchListPage.tsx`
- [x] T042 [P] [US1] Create BranchFormPage (create/edit branch with code, name, address, phone, state_code) in `packages/frontend/src/pages/BranchFormPage.tsx`
- [x] T043 [P] [US1] Create StockTransferPage (select source/dest branch, search products, enter quantities, submit) in `packages/frontend/src/pages/StockTransferPage.tsx`
- [x] T044 [P] [US1] Create StockTransferHistoryPage (list transfers with filters by branch, date, product) in `packages/frontend/src/pages/StockTransferHistoryPage.tsx`
- [x] T045 [US1] Create ConsolidatedDashboardPage (cross-branch totals, per-branch breakdown table) for owners in `packages/frontend/src/pages/ConsolidatedDashboardPage.tsx`
- [x] T046 [US1] Update existing DashboardPage to show branch-specific data using BranchContext in `packages/frontend/src/pages/DashboardPage.tsx`
- [x] T047 [US1] Update UserManagementPage to include branch assignment dropdown when creating/editing staff in `packages/frontend/src/pages/UserManagementPage.tsx`
- [x] T048 [US1] Add branch management routes to React Router in `packages/frontend/src/App.tsx`
- [x] T049 [US1] Add translation keys for branch management, stock transfers, and consolidated dashboard in `packages/frontend/src/i18n/en.json`
- [x] T050 [US1] Update admin tenant detail response to include branch_count and branch list in `packages/backend/src/services/admin-tenant.service.ts`
- [x] T051 [US1] Update admin frontend tenant detail page to display branch count and list in `packages/admin-frontend/src/pages/`

**Checkpoint**: Multi-branch is fully functional. Owners can create branches, assign staff, make branch-scoped sales, transfer stock, and view consolidated reports.

---

## Phase 4: User Story 2 — Offline POS Mode with Background Sync (Priority: P2)

**Goal**: Cashiers can complete cash sales when offline. Transactions sync automatically when connectivity returns. Conflicts are flagged for manager review.

**Independent Test**: Simulate network disconnection, complete 3 sales offline, restore connectivity, verify all transactions sync with permanent invoice numbers.

### Implementation for User Story 2

- [x] T052 [US2] Create migration `023_create_sync_conflicts.sql` — sync_conflicts table with branch_id, conflict_type, offline_invoice_number, synced_sale_id, transaction_data, resolution_status, resolved_by in `packages/backend/migrations/`
- [x] T053 [US2] Create Dexie.js database schema with tables: products, productVariants, taxConfigs, tenantSettings, pendingTransactions, syncMeta in `packages/frontend/src/offline/db.ts`
- [x] T054 [US2] Implement catalog cache service — download product catalog snapshot from GET /sync/catalog and store in IndexedDB in `packages/frontend/src/offline/catalog-cache.ts`
- [x] T055 [US2] Implement periodic catalog sync (configurable interval from tenant settings, default 15 min) in `packages/frontend/src/offline/catalog-cache.ts`
- [x] T056 [US2] Implement offline transaction storage — save sale data with temporary OFFLINE-prefixed invoice number to pendingTransactions table in `packages/frontend/src/offline/sync.ts`
- [x] T057 [US2] Implement background sync logic — on connectivity restore, upload pending transactions via POST /sync/transactions in chronological order, update sync status in `packages/frontend/src/offline/sync.ts`
- [x] T058 [US2] Implement conflict handler — process sync response conflicts, store in local DB, notify user in `packages/frontend/src/offline/conflict-resolver.ts`
- [x] T059 [US2] Create Workbox service worker with NetworkFirst strategy for /api/* (5s timeout), CacheFirst for images, precache app shell in `packages/frontend/src/sw/service-worker.ts`
- [x] T060 [US2] Register service worker on app startup using workbox-window and handle update lifecycle in `packages/frontend/src/App.tsx`
- [x] T061 [P] [US2] Create OfflineContext (connectivity state, sync queue count, last sync timestamp, offline duration tracking) in `packages/frontend/src/context/OfflineContext.tsx`
- [x] T062 [P] [US2] Create OfflineIndicator component (badge showing Online/Offline status, pending sync count) in `packages/frontend/src/components/OfflineIndicator.tsx`
- [x] T063 [P] [US2] Create SyncStatus component (sync progress bar, "Synced 5/5" notification) in `packages/frontend/src/components/SyncStatus.tsx`
- [x] T064 [US2] Integrate OfflineIndicator into the navigation layout in `packages/frontend/src/components/Layout.tsx`
- [x] T065 [US2] Update OfflineContext to check tenant setting `offline_enabled` — when disabled, skip service worker registration, catalog caching, and local transaction storage in `packages/frontend/src/context/OfflineContext.tsx`
- [x] T066 [US2] Create NoConnectionScreen component — displayed when connectivity is lost and offline mode is disabled for the tenant, blocking all sales with a "No Connection" message in `packages/frontend/src/components/NoConnectionScreen.tsx`
- [x] T067 [US2] Update CartContext to support offline mode — use Dexie product queries when offline, restrict to cash payments, enforce offline discount limit. When offline is disabled, block cart operations on connectivity loss in `packages/frontend/src/context/CartContext.tsx`
- [x] T068 [US2] Update POSPage to check offline_enabled: if enabled, use cached catalog when offline; if disabled, show NoConnectionScreen when offline in `packages/frontend/src/pages/POSPage.tsx`
- [x] T069 [US2] Implement offline duration enforcement — show escalating warnings at configurable intervals, block sales when max offline duration exceeded in `packages/frontend/src/offline/sync.ts`
- [x] T070 [US2] Create sync catalog endpoint GET /sync/catalog returning products, variants, categories, tax_configs, and relevant tenant settings (including offline_enabled) in `packages/backend/src/routes/tenant/sync.routes.ts`
- [x] T071 [US2] Create sync transactions endpoint POST /sync/transactions — accept batch of offline transactions, create sales with permanent invoice numbers, detect and record conflicts in `packages/backend/src/routes/tenant/sync.routes.ts`
- [x] T072 [US2] Implement SyncService — process offline transaction batch: validate, create sales, assign invoice numbers, detect stock conflicts, return results in `packages/backend/src/services/sync.service.ts`
- [x] T073 [US2] Create sync conflicts endpoints GET /sync/conflicts (list) and PUT /sync/conflicts/:id (resolve/dismiss) in `packages/backend/src/routes/tenant/sync.routes.ts`
- [x] T074 [US2] Implement SyncConflictService with list (by branch, status), resolve, and dismiss methods in `packages/backend/src/services/sync-conflict.service.ts`
- [x] T075 [US2] Register sync routes in tenant app in `packages/backend/src/tenant-app.ts`
- [x] T076 [P] [US2] Create SyncConflictsPage (list conflicts with type, details, resolve/dismiss actions) for managers in `packages/frontend/src/pages/SyncConflictsPage.tsx`
- [x] T077 [US2] Create sync Zod validation schemas (catalog query, transactions batch, conflict resolution) in `packages/backend/src/validators/sync.validator.ts`
- [x] T078 [US2] Add offline mode toggle, routes, and sync conflicts page to React Router in `packages/frontend/src/App.tsx`
- [x] T079 [US2] Add translation keys for offline mode, sync status, no-connection screen, and conflict resolution in `packages/frontend/src/i18n/en.json`
- [x] T080 [US2] Add offline_enabled (default: false), offline_max_duration_hours, offline_max_discount_percent, offline_catalog_sync_interval_minutes to tenant settings defaults in `packages/backend/src/services/` settings handling
- [x] T081 [US2] Add offline mode enable/disable toggle to SettingsPage for owners in `packages/frontend/src/pages/SettingsPage.tsx`

**Checkpoint**: Offline mode is functional. Cashiers can sell offline, transactions sync on reconnect, conflicts are reviewable by managers.

---

## Phase 5: User Story 3 — Direct ESC/POS Thermal Printer Integration (Priority: P3)

**Goal**: Receipts print directly to thermal printers via a local print agent without browser print dialogs. Configurable per terminal.

**Independent Test**: Configure a thermal printer (or virtual printer), complete a sale, verify receipt prints automatically with correct formatting.

### Implementation for User Story 3

- [x] T082 [US3] Implement printer discovery — detect USB printers via escpos-usb, support network printer configuration via IP in `packages/print-agent/src/discovery.ts`
- [x] T083 [US3] Implement ESC/POS receipt builder — generate byte commands for header, items, tax breakup, payments, barcode from receipt JSON payload in `packages/print-agent/src/printer.ts`
- [x] T084 [US3] Implement print job queue with retry logic (max 3 retries, exponential backoff) and job status tracking in `packages/print-agent/src/queue.ts`
- [x] T085 [US3] Implement print agent Express server with endpoints: POST /print, GET /printers, GET /status. CORS restricted to localhost origins in `packages/print-agent/src/server.ts`
- [x] T086 [US3] Add virtual printer mode (VIRTUAL_PRINTER=true) that logs ESC/POS output to console for testing without hardware in `packages/print-agent/src/printer.ts`
- [x] T087 [US3] Support configurable paper width (58mm and 80mm) with appropriate column counts and formatting in `packages/print-agent/src/printer.ts`
- [x] T088 [P] [US3] Create PrinterSettingsPage (connection type selector, network IP input, paper width dropdown, auto-print toggle, test print button) in `packages/frontend/src/pages/PrinterSettingsPage.tsx`
- [x] T089 [P] [US3] Create printer API client service — POST /print to localhost:8899, GET /printers, GET /status, with error handling for agent unavailable in `packages/frontend/src/services/printer.service.ts`
- [x] T090 [US3] Update sale completion flow in POSPage to call printer service when auto-print is enabled, show print error notification without blocking next sale in `packages/frontend/src/pages/POSPage.tsx`
- [x] T091 [US3] Add "Reprint" button to SaleDetailPage that sends the sale's receipt data to the printer service in `packages/frontend/src/pages/SaleDetailPage.tsx`
- [x] T092 [US3] Store printer configuration in browser localStorage (connection type, network address, paper width, auto-print toggle) — read from PrinterSettingsPage, used by printer service in `packages/frontend/src/services/printer.service.ts`
- [x] T093 [US3] Update receipt data generation in InvoiceService to output a JSON receipt payload matching the print-agent's expected format in `packages/backend/src/services/invoice.service.ts`
- [x] T094 [US3] Add printer settings route to React Router in `packages/frontend/src/App.tsx`
- [x] T095 [US3] Add translation keys for printer settings, print errors, and reprint actions in `packages/frontend/src/i18n/en.json`

**Checkpoint**: Thermal printing works. Receipts auto-print on configured terminals. Printer errors don't block sales.

---

## Phase 6: User Story 4 — Automatic Payment Verification (Priority: P4)

**Goal**: UPI payments are verified automatically via Razorpay webhooks. Card terminal integration receives payment responses. Fallback to manual verification when gateway is unreachable.

**Independent Test**: Create a sale, select UPI payment, verify QR is displayed. In test mode, simulate payment and confirm auto-completion.

### Implementation for User Story 4

- [x] T096 [US4] Create migration `025_update_payments.sql` — add verification_status and gateway_payment_id to payments table in `packages/backend/migrations/`
- [x] T097 [US4] Create PaymentGateway interface with methods: createOrder, generateQR, verifyWebhook, checkPaymentStatus in `packages/backend/src/utils/payment-gateway/interface.ts`
- [x] T098 [US4] Implement RazorpayGateway — createOrder via razorpay SDK, generateQR from order response, verifyWebhook with HMAC-SHA256 signature validation, checkPaymentStatus via API polling in `packages/backend/src/utils/payment-gateway/razorpay.ts`
- [x] T099 [US4] Create payment-gateway Zod validation schemas (create-order, manual-verify, webhook payload) in `packages/backend/src/validators/payment-gateway.validator.ts`
- [x] T100 [US4] Implement PaymentGatewayService — createOrder, getVerificationStatus (poll gateway), manualVerify, processWebhook (idempotent: check for existing payment before processing) in `packages/backend/src/services/payment-gateway.service.ts`
- [x] T101 [US4] Create payment gateway routes: POST /payments/create-order, GET /payments/:saleId/verification-status, POST /payments/:saleId/manual-verify in `packages/backend/src/routes/tenant/payment-gateway.routes.ts`
- [x] T102 [US4] Create webhook route: POST /webhooks/razorpay (no JWT auth, signature-verified) — validate signature, process payment event, update sale status in `packages/backend/src/routes/tenant/webhooks.routes.ts`
- [x] T103 [US4] Register payment-gateway and webhook routes in tenant app. Webhook route must bypass JWT auth middleware in `packages/backend/src/tenant-app.ts`
- [x] T104 [US4] Update SaleService to support payment_pending status — sale created but not completed until payment verified, with rollback if payment fails in `packages/backend/src/services/sale.service.ts`
- [x] T105 [P] [US4] Create PaymentQRCode component (display QR image, countdown timer, status polling, auto-complete on verification) in `packages/frontend/src/components/PaymentQRCode.tsx`
- [x] T106 [US4] Update PaymentModal to show PaymentQRCode when UPI is selected, poll verification status every 3 seconds, show timeout options (Check Again, Manual Verify, Cancel) in `packages/frontend/src/components/PaymentModal.tsx`
- [x] T107 [US4] Implement gateway status check — show fallback notice when gateway is unreachable, auto-switch to manual verification mode in `packages/frontend/src/components/PaymentModal.tsx`
- [x] T108 [P] [US4] Create PaymentGatewaySettingsPage (gateway provider selector, API key inputs, webhook URL display, connection test button) for owners in `packages/frontend/src/pages/PaymentGatewaySettingsPage.tsx`
- [x] T109 [US4] Add payment_gateway_provider and payment_verification_timeout_seconds to tenant settings handling in `packages/backend/src/services/` and settings routes
- [x] T110 [US4] Add payment gateway settings route to React Router in `packages/frontend/src/App.tsx`
- [x] T111 [US4] Add translation keys for payment verification, QR code, timeout, and gateway settings in `packages/frontend/src/i18n/en.json`

**Checkpoint**: UPI auto-verification works. QR codes display, payments verify via webhook, fallback to manual works when gateway is down.

---

## Phase 7: User Story 5 — Cloud Storage for Product Images (Priority: P5)

**Goal**: Product images are stored in Cloudflare R2 and served via CDN. Migration tool moves existing local images to cloud. Fallback to local storage when cloud is unavailable.

**Independent Test**: Upload a product image, verify it's stored in R2, accessible via CDN URL, and displays correctly in the product catalog.

### Implementation for User Story 5

- [x] T112 [US5] Create migration `024_update_product_images.sql` — add storage_type, storage_key, cdn_url, cdn_thumbnail_url to product_images table in `packages/backend/migrations/`
- [x] T113 [US5] Implement CloudStorageService — generatePresignedUploadUrl, confirmUpload (process image with Sharp, store thumbnail), deleteImage, with R2 client initialization from config in `packages/backend/src/services/cloud-storage.service.ts`
- [x] T114 [US5] Create cloud storage Zod validation schemas (upload-url request, confirm-upload) in `packages/backend/src/validators/cloud-storage.validator.ts`
- [x] T115 [US5] Create image upload routes: POST /images/upload-url (presigned URL), POST /images/confirm-upload (process and save) in `packages/backend/src/routes/tenant/images.routes.ts`
- [x] T116 [US5] Register image routes in tenant app in `packages/backend/src/tenant-app.ts`
- [x] T117 [US5] Update ImageService to use CloudStorageService when tenant settings image_storage_type='cloud', fallback to local Multer upload when cloud unavailable in `packages/backend/src/services/image.service.ts`
- [x] T118 [US5] Implement image migration script — read all local images from uploads/, upload to R2, update product_images rows with cdn_url, archive local files. Idempotent in `packages/backend/scripts/migrate-images.ts`
- [x] T119 [US5] Update ProductService and product routes to return cdn_url ?? url for image display, supporting both local and cloud images in `packages/backend/src/services/product.service.ts`
- [x] T120 [US5] Update frontend product image display to use cdn_url when available, fall back to local url in `packages/frontend/src/pages/ProductListPage.tsx` and `ProductFormPage.tsx`
- [x] T121 [US5] Update frontend image upload flow — request presigned URL, upload directly to R2 from browser, call confirm-upload, display CDN URL in `packages/frontend/src/pages/ProductFormPage.tsx`
- [x] T122 [US5] Implement orphaned image cleanup — when product is deleted or image replaced, delete old image from R2 in `packages/backend/src/services/cloud-storage.service.ts`
- [x] T123 [US5] Add image_storage_type to tenant settings handling and SettingsPage in `packages/frontend/src/pages/SettingsPage.tsx`
- [x] T124 [US5] Add translation keys for cloud storage settings and migration status in `packages/frontend/src/i18n/en.json`

**Checkpoint**: Cloud storage works. Images upload to R2, serve from CDN, migration tool handles Phase 1 images, fallback to local works.

---

## Phase 8: User Story 6 — Regional Language Support (Priority: P6)

**Goal**: UI displays in 7 Indian regional languages. Tenant owner sets default language, users can override. Invoices generate in the configured language. Language toggle in nav for instant switching.

**Independent Test**: Set tenant language to Hindi, navigate all major pages, verify all text in Hindi, generate an invoice in Hindi, switch to English via toggle.

### Implementation for User Story 6

- [x] T125 [US6] Create migration `026_add_language_preference.sql` — add language_preference varchar(5) column to tenant_users table in `packages/backend/migrations/`
- [x] T126 [P] [US6] Create Hindi translation files by translating all English namespace files (common, checkout, inventory, customers, reports, settings) in `packages/frontend/src/i18n/hi/`
- [x] T127 [P] [US6] Create Tamil translation files for all namespaces in `packages/frontend/src/i18n/ta/`
- [x] T128 [P] [US6] Create Telugu translation files for all namespaces in `packages/frontend/src/i18n/te/`
- [x] T129 [P] [US6] Create Kannada translation files for all namespaces in `packages/frontend/src/i18n/kn/`
- [x] T130 [P] [US6] Create Marathi translation files for all namespaces in `packages/frontend/src/i18n/mr/`
- [x] T131 [P] [US6] Create Bengali translation files for all namespaces in `packages/frontend/src/i18n/bn/`
- [x] T132 [P] [US6] Create Gujarati translation files for all namespaces in `packages/frontend/src/i18n/gu/`
- [x] T133 [US6] Update i18next configuration to register all 8 language bundles with lazy loading (load language files on demand, not all upfront) in `packages/frontend/src/i18n/config.ts` or equivalent
- [x] T134 [US6] Create LanguageToggle component (dropdown in nav showing available languages with native-script labels, e.g., "हिन्दी", "தமிழ்") in `packages/frontend/src/components/LanguageToggle.tsx`
- [x] T135 [US6] Integrate LanguageToggle into the navigation layout in `packages/frontend/src/components/Layout.tsx`
- [x] T136 [US6] Implement language preference API — PUT /users/me/language, GET /users/me/language in `packages/backend/src/routes/tenant/users.routes.ts`
- [x] T137 [US6] Update AuthContext to store effective language (user preference > tenant default > en) and apply it via i18next.changeLanguage() on login in `packages/frontend/src/context/AuthContext.tsx`
- [x] T138 [US6] Update tenant settings to support default_language — add to PUT /settings and GET /settings responses in `packages/backend/src/routes/tenant/settings.routes.ts`
- [x] T139 [US6] Add language selection to SettingsPage for owners (select tenant default language) in `packages/frontend/src/pages/SettingsPage.tsx`
- [x] T140 [US6] Add language preference to ProfilePage for individual users in `packages/frontend/src/pages/ProfilePage.tsx`
- [x] T141 [US6] Update InvoiceService to generate PDF invoices using the tenant's default_language — load correct translation namespace for invoice labels (subtotal, tax, total, etc.) in `packages/backend/src/services/invoice.service.ts`
- [x] T142 [US6] Update thermal receipt data generation to include translated labels based on tenant language in `packages/backend/src/services/invoice.service.ts`
- [x] T143 [US6] Update locale-aware formatters (dates, numbers, currency) to use the effective language's locale code (e.g., hi-IN, ta-IN) for Indian numbering in `packages/frontend/src/utils/formatters.ts`
- [x] T144 [US6] Create Hindi translation files for admin frontend in `packages/admin-frontend/src/i18n/hi/` (admin frontend gets Hindi as a starting point; other languages deferred)

**Checkpoint**: Regional language support works. UI switches instantly, invoices generate in the configured language, formatting follows locale conventions.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: E2E tests, admin panel updates, documentation, and cleanup

- [x] T145 [P] Create Playwright E2E test for multi-branch workflow: create branch, assign staff, make sales at both branches, verify consolidated dashboard in `e2e/tests/multi-branch.spec.ts`
- [x] T146 [P] Create Playwright E2E test for stock transfer: transfer stock between branches, verify inventory updates at both in `e2e/tests/stock-transfer.spec.ts`
- [x] T147 [P] Create Playwright E2E test for offline mode: enable offline mode in tenant settings, simulate disconnect, complete cash sale, reconnect, verify sync in `e2e/tests/offline-pos.spec.ts`
- [x] T148 [P] Create Playwright E2E test for payment verification: initiate UPI payment, verify QR display, test timeout fallback in `e2e/tests/payment-verification.spec.ts`
- [x] T149 [P] Create Playwright E2E test for regional language: switch to Hindi, verify all pages render in Hindi, generate Hindi invoice in `e2e/tests/regional-language.spec.ts`
- [x] T150 Update admin platform reports endpoint to include branch_count, offline_sync_conflicts_today, and payment_verification breakdown in `packages/backend/src/services/admin-tenant.service.ts`
- [x] T151 Update admin frontend platform dashboard to display branch and sync metrics in `packages/admin-frontend/src/pages/`
- [x] T152 [P] Add audit trail logging for new operations: branch.created, branch.updated, stock_transfer.created, sync.completed, payment.verified in `packages/backend/src/services/` (use existing tenant_events table)
- [x] T153 [P] Update SettingsPage to organize Phase 2 settings into sections (Offline Mode, Payment Gateway, Cloud Storage, Language) in `packages/frontend/src/pages/SettingsPage.tsx`
- [x] T154 Run all Playwright E2E tests and fix any failures
- [x] T155 Verify quickstart.md steps work end-to-end on a clean environment

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3–8)**: All depend on Foundational phase completion
  - US1 (Multi-Branch) should be completed first — other stories need branch_id context
  - US2–US6 can proceed in parallel after US1
- **Polish (Phase 9)**: Depends on all user stories being complete

### User Story Dependencies

- **US1 (Multi-Branch) — P1**: Must complete first. All other stories operate within a branch context.
- **US2 (Offline) — P2**: Depends on US1 (needs branch_id in offline transactions). No dependency on US3–US6.
- **US3 (Printing) — P3**: Depends on US1 (branch-scoped receipts). No dependency on US2, US4, US5, US6.
- **US4 (Payments) — P4**: Depends on US1 (branch-scoped sales). No dependency on US2, US3, US5, US6.
- **US5 (Cloud Storage) — P5**: Depends on US1 (multi-branch image serving). No dependency on US2, US3, US4, US6.
- **US6 (Regional Languages) — P6**: Depends on US1 (branch context for language settings). No dependency on US2–US5. Translation files (T123–T129) can all be created in parallel.

### Within Each User Story

- Migrations before models/types
- Models/validators before services
- Services before routes
- Routes before frontend pages
- Backend before frontend (API must exist for frontend to call)

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- Foundational config tasks (T018, T019) can run in parallel with each other
- Within US1: validators (T021, T022) in parallel; frontend pages (T041–T044) in parallel
- Within US2: context + components (T061–T063) in parallel; after US2 backend is done
- Within US3: frontend (T088, T089) in parallel with print agent development
- Within US4: components (T105, T108) in parallel
- Within US6: all 7 translation file tasks (T126–T132) can run in parallel
- US2, US3, US4, US5, US6 can all proceed in parallel after US1 completes (if team capacity allows)
- All E2E tests (T145–T149) can run in parallel

---

## Parallel Example: User Story 1

```bash
# Launch validators in parallel:
Task: "Create branch Zod validation schemas in packages/backend/src/validators/branch.validator.ts"
Task: "Create stock-transfer Zod validation schemas in packages/backend/src/validators/stock-transfer.validator.ts"

# Launch frontend pages in parallel (after backend routes are done):
Task: "Create BranchListPage in packages/frontend/src/pages/BranchListPage.tsx"
Task: "Create BranchFormPage in packages/frontend/src/pages/BranchFormPage.tsx"
Task: "Create StockTransferPage in packages/frontend/src/pages/StockTransferPage.tsx"
Task: "Create StockTransferHistoryPage in packages/frontend/src/pages/StockTransferHistoryPage.tsx"
```

## Parallel Example: After US1 Completes

```bash
# Launch US2, US3, US4, US5, US6 backends in parallel:
Task: "US2 - Create Dexie.js database schema in packages/frontend/src/offline/db.ts"
Task: "US3 - Implement printer discovery in packages/print-agent/src/discovery.ts"
Task: "US4 - Create PaymentGateway interface in packages/backend/src/utils/payment-gateway/interface.ts"
Task: "US5 - Implement CloudStorageService in packages/backend/src/services/cloud-storage.service.ts"
Task: "US6 - Create Hindi translation files in packages/frontend/src/i18n/hi/"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (Multi-Branch)
4. **STOP and VALIDATE**: Test multi-branch independently — create branches, assign staff, make sales, transfer stock, view reports
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add US1 (Multi-Branch) → Test independently → Deploy/Demo (MVP!)
3. Add US2 (Offline Mode) → Test independently → Deploy/Demo
4. Add US3 (Thermal Printing) → Test independently → Deploy/Demo
5. Add US4 (Payment Verification) → Test independently → Deploy/Demo
6. Add US5 (Cloud Storage) → Test independently → Deploy/Demo
7. Add US6 (Regional Languages) → Test independently → Deploy/Demo
8. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. All developers work on US1 (Multi-Branch) — it's the prerequisite
3. Once US1 is done:
   - Developer A: US2 (Offline Mode)
   - Developer B: US3 (Printing) + US5 (Cloud Storage)
   - Developer C: US4 (Payment Verification) + US6 (Regional Languages)
4. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable (after US1)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Migration numbering assumes Phase 1 ended at migration 015. Adjust if different.
- US5 migration (T109) is numbered 024 but should run after US2's 023. Execution order follows migration numbering.
- US6 translation files (T123–T129) are the most parallelizable tasks in the project — all 7 can be created simultaneously.
