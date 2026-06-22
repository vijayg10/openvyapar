# Tasks: Core POS System (Phase 1 MVP)

**Input**: Design documents from `specs/001-core-pos-system/`

**Prerequisites**: plan.md (required), spec.md (required), data-model.md, contracts/, research.md, quickstart.md

**Tests**: Unit tests for critical business logic (GST, discounts, inventory). E2E tests via Playwright MCP per constitution mandate.

**Organization**: Tasks grouped by user story. Note: implementation order differs from spec priority because US6 (Auth/RBAC) and US2 (Products/Inventory) are foundational prerequisites that must be built before US1 (Sales).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup

**Purpose**: Monorepo initialization, tooling, Docker, and shared configuration

- [x] T001 Initialize pnpm monorepo with pnpm-workspace.yaml and root package.json
- [x] T002 [P] Create packages/backend package.json with TypeScript, Express, Kysely, Knex, Zod, and all backend dependencies
- [x] T003 [P] Create packages/frontend package.json with React 18, Vite 6, React Router 6, Reactstrap, react-i18next, and TypeScript
- [x] T004 [P] Create packages/admin-frontend package.json with React 18, Vite 6, Reactstrap, react-i18next, and TypeScript
- [x] T005 [P] Create e2e/ package.json with Playwright and playwright.config.ts
- [x] T006 [P] Configure TypeScript strict mode: packages/backend/tsconfig.json, packages/frontend/tsconfig.json, packages/admin-frontend/tsconfig.json
- [x] T007 [P] Configure ESLint 9 flat config at root with shared rules for all packages
- [x] T008 [P] Create docker-compose.yml with PostgreSQL 16, Prometheus, and Grafana services
- [x] T009 [P] Create packages/backend/.env.example with all environment variables from quickstart.md
- [x] T010 Create packages/backend/src/config/env.ts with Zod schema for environment variable validation
- [x] T011 [P] Create packages/backend/knexfile.ts with migration and seed directory configuration
- [x] T012 [P] Create packages/frontend/vite.config.ts and packages/admin-frontend/vite.config.ts with React plugin and proxy config
- [x] T013 [P] Create .gitignore with node_modules, dist, uploads, .env, coverage entries

**Checkpoint**: `pnpm install` succeeds, `docker compose up postgres -d` starts PostgreSQL, TypeScript compiles in all packages.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, auth, RBAC, tenant isolation, i18n, and shared infrastructure. Maps to US6 (Auth/Roles) which is foundational despite P6 spec priority.

**CRITICAL**: No user story work can begin until this phase is complete.

- [x] T014 Create migration 001_create_tenants.ts in packages/backend/migrations/
- [x] T015 Create migration 002_create_admin_users.ts in packages/backend/migrations/
- [x] T016 Create migration 003_create_tenant_users.ts in packages/backend/migrations/
- [x] T017 Create migration 004_create_categories.ts in packages/backend/migrations/
- [x] T018 Create migration 005_create_products_and_variants.ts in packages/backend/migrations/
- [x] T019 Create migration 006_create_inventory.ts in packages/backend/migrations/
- [x] T020 Create migration 007_create_customers.ts in packages/backend/migrations/
- [x] T021 Create migration 008_create_sales_and_items.ts in packages/backend/migrations/
- [x] T022 Create migration 009_create_payments.ts in packages/backend/migrations/
- [x] T023 Create migration 010_create_tax_config.ts in packages/backend/migrations/
- [x] T024 Create migration 011_create_invoices.ts in packages/backend/migrations/
- [x] T025 Create migration 012_create_refunds.ts in packages/backend/migrations/
- [x] T026 Create migration 013_create_shifts.ts in packages/backend/migrations/
- [x] T027 Create migration 014_create_event_logs.ts in packages/backend/migrations/
- [x] T028 Create migration 015_create_held_sales.ts in packages/backend/migrations/
- [x] T029 Create Kysely database client and typed schema in packages/backend/src/config/database.ts
- [x] T030 [P] Define Kysely table types for all 21 entities in packages/backend/src/models/types.ts
- [x] T031 [P] Create tenant isolation middleware in packages/backend/src/middleware/tenant.ts (extract tenantId from JWT, attach to request)
- [x] T032 [P] Create error handler middleware in packages/backend/src/middleware/error-handler.ts with standard error response format
- [x] T033 [P] Create audit logging middleware in packages/backend/src/middleware/audit.ts for tenant_events and admin_events
- [x] T034 Implement JWT auth service in packages/backend/src/services/auth.service.ts (login, token generation, password hashing with bcryptjs)
- [x] T035 [P] Create Zod validators for auth requests in packages/backend/src/validators/auth.validators.ts
- [x] T036 Create auth middleware in packages/backend/src/middleware/auth.ts (JWT verification, role extraction)
- [x] T037 Create RBAC middleware in packages/backend/src/middleware/rbac.ts (role-based route guards: owner/manager/cashier)
- [x] T038 Create rate limiting middleware for auth endpoints in packages/backend/src/middleware/rate-limit.ts (express-rate-limit, in-memory)
- [x] T039 Create tenant auth routes: POST /api/auth/login in packages/backend/src/routes/tenant/auth.routes.ts
- [x] T040 Create shift open/close routes: POST /api/auth/shift/open, POST /api/auth/shift/close in packages/backend/src/routes/tenant/auth.routes.ts
- [x] T041 [P] Create shift service in packages/backend/src/services/shift.service.ts (open, close, expected cash calculation)
- [x] T042 Create tenant user CRUD routes in packages/backend/src/routes/tenant/users.routes.ts (GET, POST, PUT, DELETE /api/users)
- [x] T043 [P] Create tenant user service in packages/backend/src/services/tenant-user.service.ts
- [x] T044 [P] Create tenant settings routes in packages/backend/src/routes/tenant/settings.routes.ts (GET, PUT /api/settings)
- [x] T045 Create Express tenant app in packages/backend/src/tenant-app.ts (mount all tenant routes, middleware chain)
- [x] T046 Create Express admin app in packages/backend/src/admin-app.ts (mount admin routes, separate auth)
- [x] T047 Create server entry point in packages/backend/src/server.ts (start both apps on ports 4000 and 5001)
- [x] T048 [P] Create health check route: GET /api/health in packages/backend/src/routes/tenant/health.routes.ts
- [x] T049 [P] Create Prometheus metrics endpoint: GET /api/metrics in packages/backend/src/routes/tenant/metrics.routes.ts (prom-client)
- [x] T050 [P] Create Swagger setup in packages/backend/src/config/swagger.ts (swagger-jsdoc + swagger-ui-express)
- [x] T051 Create seed script with admin user, sample tenant, sample users, and tax configs in packages/backend/seeds/001_initial_data.ts
- [x] T052 [P] Set up i18n in packages/frontend/src/i18n/config.ts with react-i18next, English namespace files
- [x] T053 [P] Set up i18n in packages/admin-frontend/src/i18n/config.ts with react-i18next, English namespace files
- [x] T054 Create AuthContext provider in packages/frontend/src/context/AuthContext.tsx (login, logout, JWT storage, role)
- [x] T055 [P] Create ThemeContext provider in packages/frontend/src/context/ThemeContext.tsx
- [x] T056 Create API client with auth interceptor in packages/frontend/src/services/api.ts (axios or fetch wrapper with JWT header)
- [x] T057 Create ProtectedRoute component with RBAC in packages/frontend/src/components/ProtectedRoute.tsx
- [x] T058 Create shared layout components: Sidebar, Header, Footer in packages/frontend/src/components/layout/
- [x] T059 Create Login page in packages/frontend/src/pages/LoginPage.tsx (phone + password form)
- [x] T060 Create App.tsx with React Router, AuthContext, ThemeContext, and route definitions in packages/frontend/src/App.tsx
- [x] T061 [P] Create admin AuthContext and API client in packages/admin-frontend/src/context/AuthContext.tsx and packages/admin-frontend/src/services/api.ts
- [x] T062 [P] Create admin Login page in packages/admin-frontend/src/pages/LoginPage.tsx (email + password)
- [x] T063 Create admin App.tsx with routes in packages/admin-frontend/src/App.tsx
- [x] T064 Unit test: auth service (password hashing, JWT generation, token verification) in packages/backend/tests/unit/auth.service.test.ts

**Checkpoint**: Backend starts on ports 4000/5001. Login works for tenant users and admin. RBAC enforced. Migrations run. Seeds populate. Frontend shows login page. i18n loads English translations.

---

## Phase 3: User Story 2 - Product and Inventory Management (Priority: P2)

**Goal**: Complete product catalog with categories, variants, images, inventory tracking, and low-stock alerts.

**Independent Test**: Create a product with variants, categories, and images. Verify inventory tracking, low-stock alerts, and adjustment logging.

**Note**: US2 is built before US1 because products are a prerequisite for sales.

### Implementation for User Story 2

- [x] T065 [P] [US2] Create Zod validators for product requests in packages/backend/src/validators/product.validators.ts
- [x] T066 [P] [US2] Create Zod validators for category requests in packages/backend/src/validators/category.validators.ts
- [x] T067 [P] [US2] Create Zod validators for inventory requests in packages/backend/src/validators/inventory.validators.ts
- [x] T068 [US2] Create category service in packages/backend/src/services/category.service.ts (CRUD, tree query, delete guard if products exist)
- [x] T069 [US2] Create product service in packages/backend/src/services/product.service.ts (CRUD, search by barcode/SKU/name, soft delete)
- [x] T070 [US2] Create product variant service in packages/backend/src/services/variant.service.ts (CRUD per product)
- [x] T071 [US2] Create image upload service in packages/backend/src/services/image.service.ts (Multer + Sharp thumbnail generation)
- [x] T072 [US2] Create inventory service in packages/backend/src/services/inventory.service.ts (stock tracking, low-stock query, adjustment with logging)
- [x] T073 [US2] Create barcode generator utility in packages/backend/src/utils/barcode.ts (Code-128 / EAN-13 generation)
- [x] T074 [US2] Create category routes in packages/backend/src/routes/tenant/categories.routes.ts (GET tree, POST, PUT, DELETE)
- [x] T075 [US2] Create product routes in packages/backend/src/routes/tenant/products.routes.ts (GET list, GET search, GET :id, POST, PUT, DELETE, POST images)
- [x] T076 [US2] Create inventory routes in packages/backend/src/routes/tenant/inventory.routes.ts (GET stock, GET low-stock, PUT adjust)
- [x] T077 [US2] Create i18n namespace for products in packages/frontend/src/i18n/en/products.json and packages/frontend/src/i18n/en/inventory.json
- [x] T078 [US2] Create ProductList page in packages/frontend/src/pages/products/ProductListPage.tsx (table with search, filter by category)
- [x] T079 [US2] Create ProductForm page in packages/frontend/src/pages/products/ProductFormPage.tsx (create/edit with variants, image upload)
- [x] T080 [US2] Create ProductVariants page in packages/frontend/src/pages/products/ProductVariantsPage.tsx
- [x] T081 [US2] Create CategoryManagement page in packages/frontend/src/pages/categories/CategoryPage.tsx (tree view, CRUD)
- [x] T082 [US2] Create InventoryList page in packages/frontend/src/pages/inventory/InventoryPage.tsx (stock levels, adjustments)
- [x] T083 [US2] Create LowStockAlerts page in packages/frontend/src/pages/inventory/LowStockPage.tsx
- [x] T084 [US2] Unit test: inventory adjustment logging in packages/backend/tests/unit/inventory.service.test.ts
- [x] T085 [US2] E2E test: create product with variants, verify in catalog via Playwright MCP in e2e/tests/products.spec.ts

**Checkpoint**: Manager can create products with variants, categories, images. Inventory tracked. Low-stock alerts visible. Adjustments logged.

---

## Phase 4: User Story 1 + User Story 7 - Sales & Billing + GST Invoices (Priority: P1 + P7)

**Goal**: Complete billing workflow: cart, discounts, GST calculations, split payments, hold/recall, invoice generation (thermal + PDF), inventory decrement on sale.

**Independent Test**: Log in as cashier, open shift, add items to cart, apply discount, split payment, complete sale, verify invoice and inventory update.

**Note**: US7 (Invoices) is merged with US1 because invoice generation is integral to sale completion.

### Implementation for User Story 1 + 7

- [x] T086 [P] [US1] Create GST calculator utility in packages/backend/src/utils/gst-calculator.ts (CGST/SGST split, IGST, tax-inclusive/exclusive modes)
- [x] T087 [P] [US1] Create invoice number generator in packages/backend/src/utils/invoice-number.ts (tenant-scoped, financial-year-aware, concurrent-safe with SELECT FOR UPDATE)
- [x] T088 [P] [US1] Create Zod validators for sale requests in packages/backend/src/validators/sale.validators.ts
- [x] T089 [US1] Create sale service in packages/backend/src/services/sale.service.ts (create sale from cart, apply discounts, calculate GST, record payments, decrement inventory — all in a transaction)
- [x] T090 [US1] Create held sale service in packages/backend/src/services/held-sale.service.ts (hold, list, recall, discard)
- [x] T091 [US1] Create discount service in packages/backend/src/services/discount.service.ts (flat/percentage, per-item/total, manager approval threshold check)
- [x] T092 [US1] Create PDF invoice generator in packages/backend/src/utils/pdf-generator.ts (A4/A5 GST invoice with all mandatory fields)
- [x] T093 [US1] Create thermal receipt formatter in packages/backend/src/utils/thermal-formatter.ts (80mm receipt data structure)
- [x] T094 [US1] Create invoice service in packages/backend/src/services/invoice.service.ts (generate invoice record, PDF, thermal data on sale completion)
- [x] T095 [US1] Create sale routes in packages/backend/src/routes/tenant/sales.routes.ts (POST create, GET list, GET :id, POST hold, GET held, POST recall, DELETE held/:id)
- [x] T096 [US1] Create invoice routes in packages/backend/src/routes/tenant/invoices.routes.ts (GET :saleId, GET :saleId/pdf, GET :saleId/thermal)
- [x] T097 [US1] Create i18n namespace for sales/billing in packages/frontend/src/i18n/en/sales.json and packages/frontend/src/i18n/en/invoices.json
- [x] T098 [US1] Create CartContext provider in packages/frontend/src/context/CartContext.tsx (add/remove items, quantities, variants, discounts, tax calculation)
- [x] T099 [US1] Create POS billing page in packages/frontend/src/pages/pos/POSPage.tsx (product search, cart, discount, payment, barcode scanner input)
- [x] T100 [US1] Create PaymentModal component in packages/frontend/src/components/pos/PaymentModal.tsx (cash/UPI/card, split payment, change calculation)
- [x] T101 [US1] Create InvoiceView component in packages/frontend/src/components/invoices/InvoiceView.tsx (GST invoice display with all fields)
- [x] T102 [US1] Create ThermalReceipt component with print CSS in packages/frontend/src/components/invoices/ThermalReceipt.tsx (80mm format, window.print)
- [x] T103 [US1] Create SalesList page in packages/frontend/src/pages/sales/SalesListPage.tsx (date range, cashier filter)
- [x] T104 [US1] Create SaleDetail page in packages/frontend/src/pages/sales/SaleDetailPage.tsx (items, payments, invoice link)
- [x] T105 [US1] Create HeldSales component in packages/frontend/src/components/pos/HeldSales.tsx (list, recall, discard)
- [x] T106 [US1] Unit test: GST calculator (all tax slabs, inclusive/exclusive, intra/inter-state) in packages/backend/tests/unit/gst-calculator.test.ts
- [x] T107 [US1] Unit test: invoice number generation (sequential, concurrent, financial year rollover) in packages/backend/tests/unit/invoice-number.test.ts
- [x] T108 [US1] Unit test: discount service (flat, percentage, threshold approval) in packages/backend/tests/unit/discount.service.test.ts
- [x] T109 [US1] E2E test: complete sale flow (add items, discount, split payment, verify invoice) via Playwright MCP in e2e/tests/sales.spec.ts

**Checkpoint**: Cashier can complete full billing workflow. GST invoices generated correctly. Split payments work. Hold/recall works. Thermal receipt printable. Inventory decremented.

---

## Phase 5: User Story 3 - Customer Management (Priority: P3)

**Goal**: Customer profiles, purchase history, credit accounts, link customer to sale.

**Independent Test**: Create customer, link to sale, verify purchase history and credit balance.

### Implementation for User Story 3

- [x] T110 [P] [US3] Create Zod validators for customer requests in packages/backend/src/validators/customer.validators.ts
- [x] T111 [US3] Create customer service in packages/backend/src/services/customer.service.ts (CRUD, search by phone/name, purchase history, credit balance)
- [x] T112 [US3] Create customer routes in packages/backend/src/routes/tenant/customers.routes.ts (GET list/search, POST, GET :id with history, PUT)
- [x] T113 [US3] Create i18n namespace in packages/frontend/src/i18n/en/customers.json
- [x] T114 [US3] Create CustomerList page in packages/frontend/src/pages/customers/CustomerListPage.tsx (search by phone/name)
- [x] T115 [US3] Create CustomerForm page in packages/frontend/src/pages/customers/CustomerFormPage.tsx
- [x] T116 [US3] Create CustomerDetail page in packages/frontend/src/pages/customers/CustomerDetailPage.tsx (profile, purchase history, credit balance, sales summary)
- [x] T117 [US3] Add customer selection to POS page in packages/frontend/src/pages/pos/POSPage.tsx (optional customer link during sale)
- [x] T118 [US3] E2E test: create customer, link to sale, verify history via Playwright MCP in e2e/tests/customers.spec.ts

**Checkpoint**: Customers can be created, searched, linked to sales. Purchase history and credit balance visible.

---

## Phase 6: User Story 4 - Returns, Refunds, and Exchanges (Priority: P4)

**Goal**: Return against invoice, refund processing (cash/credit note/original method), exchanges, manager approval, inventory restock, audit trail.

**Independent Test**: Complete a sale, process partial return, verify refund, inventory restock, and audit log.

### Implementation for User Story 4

- [x] T119 [P] [US4] Create Zod validators for refund requests in packages/backend/src/validators/refund.validators.ts
- [x] T120 [US4] Create refund service in packages/backend/src/services/refund.service.ts (process return, restock inventory, manager approval check, exchange flow as linked return + new sale)
- [x] T121 [US4] Create refund routes: POST /api/sales/:id/refund in packages/backend/src/routes/tenant/sales.routes.ts
- [x] T122 [US4] Create i18n namespace in packages/frontend/src/i18n/en/refunds.json
- [x] T123 [US4] Create RefundModal component in packages/frontend/src/components/refunds/RefundModal.tsx (select items/quantities from original invoice, choose refund method)
- [x] T124 [US4] Create RefundHistory page in packages/frontend/src/pages/refunds/RefundListPage.tsx
- [x] T125 [US4] Add refund initiation button to SaleDetailPage in packages/frontend/src/pages/sales/SaleDetailPage.tsx
- [x] T126 [US4] Unit test: refund service (partial return, full return, exchange, manager approval threshold) in packages/backend/tests/unit/refund.service.test.ts
- [x] T127 [US4] E2E test: process return and verify inventory restock via Playwright MCP in e2e/tests/refunds.spec.ts

**Checkpoint**: Returns and refunds process correctly. Exchanges create linked transactions. Manager approval enforced. Inventory restocked.

---

## Phase 7: User Story 5 - Reporting and Analytics Dashboard (Priority: P5)

**Goal**: Dashboard with today's metrics, date-range reports (sales, products, GST, inventory, cashier), export to CSV/PDF.

**Independent Test**: Generate sales data, verify dashboard accuracy, GST report matches invoice totals, export downloads.

### Implementation for User Story 5

- [x] T128 [US5] Create report service in packages/backend/src/services/report.service.ts (dashboard metrics, sales report, product performance, GST summary with GSTR-1 format, inventory valuation, cashier summary)
- [x] T129 [US5] Create export service in packages/backend/src/services/export.service.ts (CSV generation, PDF report generation)
- [x] T130 [US5] Create report routes in packages/backend/src/routes/tenant/reports.routes.ts (GET dashboard, sales, products, tax, inventory, cashier, export)
- [x] T131 [US5] Create i18n namespace in packages/frontend/src/i18n/en/reports.json
- [x] T132 [US5] Create Dashboard page in packages/frontend/src/pages/DashboardPage.tsx (today's sales, transactions, avg ticket, top products, payment split)
- [x] T133 [US5] Create SalesReport page in packages/frontend/src/pages/reports/SalesReportPage.tsx (date range, table, chart)
- [x] T134 [US5] Create ProductReport page in packages/frontend/src/pages/reports/ProductReportPage.tsx
- [x] T135 [US5] Create TaxReport page in packages/frontend/src/pages/reports/TaxReportPage.tsx (GSTR-1 format: B2B, B2C large, B2C small)
- [x] T136 [US5] Create InventoryReport page in packages/frontend/src/pages/reports/InventoryReportPage.tsx (valuation at cost)
- [x] T137 [US5] Create CashierReport page in packages/frontend/src/pages/reports/CashierReportPage.tsx
- [x] T138 [US5] Add export buttons (CSV, PDF) to all report pages in packages/frontend/src/components/reports/ExportButton.tsx
- [x] T139 [US5] Unit test: GST summary report accuracy (GSTR-1 format matches invoice totals) in packages/backend/tests/unit/report.service.test.ts
- [x] T140 [US5] E2E test: dashboard loads with metrics, export downloads file via Playwright MCP in e2e/tests/reports.spec.ts

**Checkpoint**: Dashboard shows live metrics. All reports generate correctly. GST summary matches invoices. CSV/PDF exports work.

---

## Phase 8: User Story 6 - Employee Management UI (Priority: P6)

**Goal**: Frontend for user management, shift reports, and audit trail viewing. Backend already built in Phase 2.

**Independent Test**: Create users with different roles, verify RBAC restrictions, view shift closing reports and audit trail.

**Note**: Backend auth/RBAC/shift logic was built in Phase 2 (Foundational). This phase adds the remaining frontend pages and any missing backend pieces.

### Implementation for User Story 6

- [x] T141 [US6] Create i18n namespace in packages/frontend/src/i18n/en/users.json and packages/frontend/src/i18n/en/shifts.json
- [x] T142 [US6] Create UserManagement page in packages/frontend/src/pages/users/UserManagementPage.tsx (list, create, edit, deactivate — owner only)
- [x] T143 [US6] Create ShiftReport component in packages/frontend/src/components/shifts/ShiftReport.tsx (opening/closing cash, expected vs actual, discrepancy)
- [x] T144 [US6] Create AuditTrail page in packages/frontend/src/pages/audit/AuditTrailPage.tsx (filterable event log)
- [x] T145 [US6] Create audit trail route: GET /api/events in packages/backend/src/routes/tenant/events.routes.ts
- [x] T146 [US6] Create Profile page in packages/frontend/src/pages/ProfilePage.tsx (own profile, change password)
- [x] T147 [US6] Create Settings page in packages/frontend/src/pages/SettingsPage.tsx (tenant settings — owner only: tax mode, locale, thresholds)
- [x] T148 [US6] E2E test: RBAC enforcement (cashier cannot access settings, manager cannot manage users) via Playwright MCP in e2e/tests/rbac.spec.ts

**Checkpoint**: Users manageable by owner. Roles enforced across UI. Shift reports display. Audit trail browsable.

---

## Phase 9: User Story 8 - Platform Admin Management (Priority: P8)

**Goal**: Separate admin panel for tenant management, platform metrics, and admin user management.

**Independent Test**: Login as admin, create tenant, verify tenant can login to POS.

### Implementation for User Story 8

- [x] T149 [P] [US8] Create admin auth routes: POST /api/admin/auth/login in packages/backend/src/routes/admin/auth.routes.ts
- [x] T150 [P] [US8] Create admin tenant routes in packages/backend/src/routes/admin/tenants.routes.ts (GET list, POST, GET :id, PUT)
- [x] T151 [P] [US8] Create admin user routes in packages/backend/src/routes/admin/users.routes.ts (GET, POST, PUT)
- [x] T152 [US8] Create admin overview report route: GET /api/admin/reports/overview in packages/backend/src/routes/admin/reports.routes.ts
- [x] T153 [US8] Create admin tenant service in packages/backend/src/services/admin-tenant.service.ts (CRUD, stats, suspend/activate)
- [x] T154 [US8] Create i18n namespace in packages/admin-frontend/src/i18n/en/admin.json
- [x] T155 [US8] Create admin layout components in packages/admin-frontend/src/components/layout/
- [x] T156 [US8] Create admin Dashboard page in packages/admin-frontend/src/pages/DashboardPage.tsx (platform overview: tenants, transactions, revenue)
- [x] T157 [US8] Create TenantList page in packages/admin-frontend/src/pages/tenants/TenantListPage.tsx
- [x] T158 [US8] Create TenantForm page in packages/admin-frontend/src/pages/tenants/TenantFormPage.tsx
- [x] T159 [US8] Create TenantDetail page in packages/admin-frontend/src/pages/tenants/TenantDetailPage.tsx (details, stats, suspend action)
- [x] T160 [US8] Create AdminUserManagement page in packages/admin-frontend/src/pages/users/AdminUserPage.tsx
- [x] T161 [US8] E2E test: admin creates tenant, tenant logs in via Playwright MCP in e2e/tests/admin.spec.ts

**Checkpoint**: Admin panel fully functional. Tenants manageable. Platform metrics visible. Admin RBAC enforced.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Quality, performance, accessibility, and E2E validation across all stories

- [x] T162 [P] Add Swagger JSDoc annotations to all route handlers in packages/backend/src/routes/
- [x] T163 [P] Add WCAG 2.1 AA accessibility: keyboard navigation, ARIA labels across all frontend components
- [x] T164 [P] Configure Vite code splitting per route with lazy loading in packages/frontend/src/App.tsx and packages/admin-frontend/src/App.tsx
- [x] T165 [P] Add loading states and error boundaries to all pages in packages/frontend/src/components/
- [x] T166 [P] Verify all UI text uses i18n translation keys — no hardcoded strings (lint check)
- [x] T167 [P] Add bundle size monitoring to CI (fail if route bundle exceeds 200KB gzipped)
- [x] T168 Run full Playwright E2E suite via MCP against running frontend to validate all user stories
- [x] T169 Run quickstart.md validation: fresh setup from clone to working app

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **US2 Products (Phase 3)**: Depends on Foundational — prerequisite for US1
- **US1+US7 Sales+Invoices (Phase 4)**: Depends on US2 (needs products in catalog)
- **US3 Customers (Phase 5)**: Depends on Foundational — can start after Phase 2 (parallel with US2 if staffed)
- **US4 Refunds (Phase 6)**: Depends on US1 (needs completed sales to refund)
- **US5 Reports (Phase 7)**: Depends on US1 (needs sales data for reports)
- **US6 Employee UI (Phase 8)**: Depends on Foundational (backend done in Phase 2, frontend here)
- **US8 Admin (Phase 9)**: Depends on Foundational — can start after Phase 2
- **Polish (Phase 10)**: Depends on all user stories complete

### Parallel Opportunities

With multiple developers:
1. Team completes Setup + Foundational together
2. Once Foundational done:
   - Developer A: US2 (Products) → US1+US7 (Sales) → US4 (Refunds)
   - Developer B: US3 (Customers) → US5 (Reports)
   - Developer C: US6 (Employee UI) → US8 (Admin)
3. Polish phase after all stories merge

### Within Each User Story

- Zod validators before services (types inform implementation)
- Services before routes (business logic before HTTP layer)
- Backend before frontend (API before UI)
- Core implementation before E2E test
- E2E test MUST pass before story is marked complete (constitution mandate)

---

## Implementation Strategy

### MVP First (US2 + US1 + US7)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (auth, DB, migrations)
3. Complete Phase 3: US2 Products & Inventory
4. Complete Phase 4: US1+US7 Sales & Invoices
5. **STOP and VALIDATE**: Full billing workflow works end-to-end
6. Run E2E tests via Playwright MCP

### Incremental Delivery

1. Setup + Foundational → Infrastructure ready
2. US2 Products → Product catalog browsable (demo!)
3. US1+US7 Sales → Full billing workflow (MVP!)
4. US3 Customers → Customer tracking added
5. US4 Refunds → Returns processing added
6. US5 Reports → Analytics and GST compliance
7. US6 Employee UI → Full RBAC enforcement visible
8. US8 Admin → Platform management
9. Polish → Production-ready

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently testable after completion
- E2E tests via Playwright MCP are mandatory per constitution (Principle II)
- All UI text must use i18n translation keys per constitution (Principle V)
- All dependencies (PostgreSQL) can be started via `docker compose up -d`
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
