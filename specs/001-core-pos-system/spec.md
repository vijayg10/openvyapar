# Feature Specification: Core POS System (Phase 1 MVP)

**Feature Branch**: `001-core-pos-system`

**Created**: 2026-05-14

**Status**: Draft

**Input**: User description: "Build a full-featured Point of Sale system as a multi-tenant SaaS platform with billing, products, inventory, customers, GST-compliant invoices, returns/refunds, reporting, and employee management."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cashier Completes a Sale (Priority: P1)

A cashier logs into the POS terminal, opens their shift with an opening cash count, searches for products by scanning a barcode or typing a name/SKU, adds items to the cart with quantities and variant selections, applies any applicable discounts (with manager approval if above threshold), views the tax breakdown, accepts payment via one or more methods (cash, UPI, card), completes the sale, and a GST-compliant invoice is automatically generated. Inventory is updated in real time.

**Why this priority**: This is the core revenue-generating workflow. Without billing capability, the system has zero value. Every other feature depends on sales being recorded.

**Independent Test**: Can be fully tested by logging in as a cashier, adding products to cart, completing payment, and verifying the invoice is generated and inventory decremented.

**Acceptance Scenarios**:

1. **Given** a cashier has opened their shift, **When** they scan a product barcode, **Then** the product is added to the cart with correct price and tax rate displayed.
2. **Given** a cart with multiple items, **When** the cashier applies a 10% discount on the total, **Then** the discount is applied and the tax is recalculated on the discounted amount.
3. **Given** a cart total of Rs. 1,500, **When** the customer pays Rs. 1,000 cash and Rs. 500 via UPI (split payment), **Then** both payment records are saved, the sale is completed, and a GST invoice is generated.
4. **Given** a completed sale, **When** viewing the invoice, **Then** it displays seller GSTIN, buyer details, HSN/SAC codes, CGST/SGST/IGST breakup, and a valid auto-incremented invoice number.
5. **Given** a cashier attempts a discount above the configured threshold, **When** no manager approval is provided, **Then** the discount is rejected with a clear message.
6. **Given** a sale is completed, **When** checking inventory for the sold products, **Then** stock levels are decremented by the exact quantities sold.

---

### User Story 2 - Product and Inventory Management (Priority: P2)

A store manager or owner manages the product catalog: creating products with names, SKUs, barcodes, HSN/SAC codes, prices, and cost prices. They organize products into categories and subcategories. They create variants (size, color) with independent pricing and stock levels. They upload product images. They monitor stock levels, receive low-stock alerts, and make manual inventory adjustments with documented reasons.

**Why this priority**: The product catalog and inventory are prerequisites for billing. Without products in the system, no sales can occur. This is the foundational data layer.

**Independent Test**: Can be tested by creating a complete product with variants, categories, images, and verifying inventory tracking, low-stock alerts, and adjustment logging.

**Acceptance Scenarios**:

1. **Given** a manager is logged in, **When** they create a product with SKU, barcode, HSN code, and two variants (S, M), **Then** the product and variants appear in the catalog with correct details.
2. **Given** a product with 50 units in stock, **When** stock drops to the configured low-stock threshold (e.g., 10), **Then** a low-stock alert is visible on the inventory screen.
3. **Given** a product, **When** the manager uploads an image, **Then** a thumbnail is generated and the image is displayed in the catalog.
4. **Given** a stock discrepancy, **When** the manager adjusts inventory with a reason ("damaged goods"), **Then** the adjustment is logged with timestamp, user, old quantity, new quantity, and reason.
5. **Given** a category tree exists, **When** a manager creates a subcategory under "Clothing", **Then** it appears nested correctly in the category hierarchy.

---

### User Story 3 - Customer Management and Purchase History (Priority: P3)

Staff create and manage customer profiles with contact details. When making a sale, they optionally link a customer to the transaction. The system tracks purchase history per customer, provides customer-wise sales summaries, and manages credit accounts for customers with outstanding balances.

**Why this priority**: Linking customers to sales enables business intelligence, repeat customer identification, and credit management — all important for retail but not blocking core billing.

**Independent Test**: Can be tested by creating a customer, linking them to a sale, and verifying purchase history and credit balance tracking.

**Acceptance Scenarios**:

1. **Given** a staff member is on the customers screen, **When** they search by phone number, **Then** matching customers are returned within 1 second.
2. **Given** a customer profile exists, **When** a sale is completed with that customer linked, **Then** the sale appears in the customer's purchase history.
3. **Given** a customer has an outstanding credit balance of Rs. 500, **When** viewing the customer profile, **Then** the credit balance is clearly displayed.
4. **Given** a customer has made 10 purchases, **When** viewing their summary, **Then** total spend, number of transactions, and average ticket size are shown.

---

### User Story 4 - Returns, Refunds, and Exchanges (Priority: P4)

A cashier or manager processes a return against an original invoice, selecting which items and quantities to return. The system supports refund via cash, credit note, or original payment method. Exchanges are handled as a linked return + new sale. Refunds above a configurable threshold require manager approval. A complete audit trail is maintained.

**Why this priority**: Returns are essential for customer satisfaction and legal compliance but depend on sales being functional first.

**Independent Test**: Can be tested by completing a sale, then processing a partial return, verifying refund, inventory re-stock, and audit trail.

**Acceptance Scenarios**:

1. **Given** a completed sale with 3 items, **When** a cashier initiates a return for 1 item, **Then** the system shows the original invoice, allows item/quantity selection, and processes the refund.
2. **Given** a refund of Rs. 2,000 (above the configured threshold of Rs. 1,000), **When** a cashier attempts to process it, **Then** manager approval is required before the refund completes.
3. **Given** a return is processed, **When** checking inventory, **Then** the returned items are added back to stock.
4. **Given** a customer wants to exchange an item, **When** processing the exchange, **Then** the system creates a linked return and new sale with the price difference calculated.

---

### User Story 5 - Reporting and Analytics Dashboard (Priority: P5)

Owners and managers access a dashboard showing today's key metrics: total sales, transaction count, average ticket size, top products, category breakdown, and payment method distribution. They generate reports for custom date ranges covering sales, product performance, GST summaries (GSTR-1 format), inventory valuation, and cashier performance. Reports can be exported to spreadsheet and PDF formats.

**Why this priority**: Reporting provides business intelligence for decision-making. Essential for operations and GST compliance but depends on sales data being accumulated first.

**Independent Test**: Can be tested by generating sales data over multiple days, then verifying dashboard metrics, report accuracy, GST summary correctness, and export functionality.

**Acceptance Scenarios**:

1. **Given** 20 sales were made today, **When** the owner opens the dashboard, **Then** total sales amount, transaction count (20), average ticket size, and top 5 products are displayed.
2. **Given** sales data for the month, **When** generating a GST summary report, **Then** it shows CGST, SGST, and IGST totals matching the sum of all invoices, in GSTR-1 format (B2B, B2C large, B2C small breakup).
3. **Given** a date range is selected, **When** exporting sales report to spreadsheet format, **Then** a downloadable file is generated with all transaction details.
4. **Given** multiple cashiers have shifts, **When** viewing the cashier summary report, **Then** each cashier's total sales, refunds, and cash-in-drawer amounts are shown.

---

### User Story 6 - Authentication, Roles, and Employee Management (Priority: P6)

A tenant (business) registers with their business details and GST number. The owner creates staff accounts with roles (owner, manager, cashier). Each role has specific access: owners have full access, managers can approve refunds and discounts but cannot modify tenant settings, cashiers can only bill and view their own shift reports. Cashiers open and close shifts with cash counts, and daily closing reports are generated. An audit trail records all critical actions.

**Why this priority**: Authentication and RBAC are foundational infrastructure, but placed at P6 because the specification should focus on user-facing value first. In implementation, this will be built early as a prerequisite.

**Independent Test**: Can be tested by creating users with different roles and verifying each role can only access their permitted actions.

**Acceptance Scenarios**:

1. **Given** an owner creates a cashier account, **When** the cashier logs in, **Then** they see only billing, customer lookup, and their shift reports — no product management or settings.
2. **Given** a cashier opens a shift with Rs. 5,000 opening cash, **When** they close the shift after making sales and receiving Rs. 8,000 in cash payments, **Then** the closing report shows expected cash (Rs. 13,000), actual cash counted, and any discrepancy.
3. **Given** a manager approves a discount, **When** viewing the audit trail, **Then** the event shows who approved, what was approved, the amount, and timestamp.
4. **Given** a new tenant registers, **When** providing business name, address, and GSTIN, **Then** the tenant is created with an owner account and default settings.

---

### User Story 7 - GST Invoice and Receipt Generation (Priority: P7)

The system generates GST-compliant invoices with all required fields: seller GSTIN, buyer details, HSN/SAC codes per item, CGST/SGST/IGST breakup, and auto-incrementing invoice numbers per tenant per financial year. Invoices are available in thermal receipt format (80mm) for receipt printers and as downloadable PDF documents (A4/A5). Invoice data is stored for compliance and retrieval.

**Why this priority**: Invoice generation is tightly coupled with sales (US1) but specified separately because it has its own compliance requirements. In implementation, it will be built alongside US1.

**Independent Test**: Can be tested by completing a sale and verifying the generated invoice has all GST-compliant fields, correct tax calculations, and is available in both thermal and PDF formats.

**Acceptance Scenarios**:

1. **Given** a sale is completed for an intra-state customer, **When** viewing the invoice, **Then** CGST and SGST are shown separately at the correct rates per HSN code.
2. **Given** a sale is completed for an inter-state customer, **When** viewing the invoice, **Then** IGST is shown instead of CGST/SGST.
3. **Given** invoice number `STORE01/2026-27/0042` was the last invoice, **When** a new sale completes, **Then** the next invoice is numbered `STORE01/2026-27/0043`.
4. **Given** an invoice is generated, **When** downloading the PDF, **Then** it contains all mandatory GST fields and is formatted for A4 printing.
5. **Given** an invoice is generated, **When** printing the thermal receipt, **Then** it is formatted for 80mm paper with business header, items, tax breakup, and totals.

---

### User Story 8 - Platform Admin Management (Priority: P8)

Platform administrators manage the multi-tenant system: creating and managing tenant accounts, viewing platform-wide metrics, and managing admin user accounts with roles (admin, sales, support). The admin panel is a separate interface from the tenant-facing POS.

**Why this priority**: Admin management is important for SaaS operations but does not affect individual tenant functionality. It can be built after tenant features are stable.

**Independent Test**: Can be tested by logging in as a platform admin, creating a tenant, and verifying the tenant can then log in and use the POS.

**Acceptance Scenarios**:

1. **Given** a platform admin is logged in, **When** they create a new tenant with business details, **Then** the tenant appears in the tenant list and can log into the POS.
2. **Given** 50 tenants are active, **When** viewing the platform overview, **Then** total tenants, active tenants, total transactions, and revenue metrics are displayed.
3. **Given** an admin creates a "sales" role admin user, **When** that user logs in, **Then** they can only view tenant lists and reports, not modify settings.

---

### Edge Cases

- What happens when a product's stock reaches zero during an active sale (another terminal sold the last unit)?
- How does the system handle a network interruption mid-payment (sale partially recorded)?
- What happens when two cashiers scan the same barcode simultaneously on different terminals?
- How does the system handle tax rate changes mid-financial year for existing products?
- What happens when a refund is attempted for a sale from a previous financial year?
- How does the system handle invoice numbering when multiple terminals complete sales simultaneously?
- What happens when a manager tries to delete a category that has products assigned?
- How does the system behave when the thermal printer is disconnected during receipt printing?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support multi-tenant data isolation — all data scoped by tenant with no cross-tenant data leakage.
- **FR-002**: System MUST authenticate tenant users via phone number and password, issuing session tokens for subsequent requests.
- **FR-003**: System MUST enforce role-based access control with three tenant roles: owner (full access), manager (operations + approvals), cashier (billing + own shift).
- **FR-004**: System MUST support product catalog management including name, SKU, barcode, HSN/SAC code, selling price, cost price, and product images.
- **FR-005**: System MUST support hierarchical product categories with unlimited nesting depth (self-referencing parent-child).
- **FR-006**: System MUST support product variants (size, color, style) with independent pricing and stock levels per variant.
- **FR-007**: System MUST track inventory per product and variant, with configurable low-stock alert thresholds.
- **FR-008**: System MUST log all inventory adjustments with timestamp, user, previous quantity, new quantity, and reason.
- **FR-009**: System MUST support cart operations: add/remove items, update quantities, select variants, and apply discounts.
- **FR-010**: System MUST support discount types: flat amount (per item or total) and percentage (per item or total), with configurable manager-approval thresholds.
- **FR-011**: System MUST calculate GST correctly: CGST+SGST for intra-state, IGST for inter-state, based on HSN/SAC tax rates.
- **FR-012**: System MUST support tax-inclusive and tax-exclusive pricing modes, configurable per tenant.
- **FR-013**: System MUST accept multiple payment methods per sale: cash (with change calculation), UPI, credit/debit card, and split payments across methods.
- **FR-014**: System MUST support hold-and-recall of bills (park a sale, resume later).
- **FR-015**: System MUST generate GST-compliant invoices with seller GSTIN, buyer details, HSN/SAC codes, tax breakup, and auto-incrementing invoice numbers per tenant per financial year.
- **FR-016**: System MUST generate invoices in thermal receipt format (80mm) and downloadable PDF (A4/A5).
- **FR-017**: System MUST support barcode-based product lookup (keyboard wedge input treated as text).
- **FR-018**: System MUST support customer profile management with name, phone, email, address, and notes.
- **FR-019**: System MUST track purchase history per customer and display customer-wise sales summaries.
- **FR-020**: System MUST support customer credit accounts with outstanding balance tracking.
- **FR-021**: System MUST support returns against original invoice with item and quantity selection.
- **FR-022**: System MUST support refund via cash, credit note, or original payment method, with manager-approval threshold.
- **FR-023**: System MUST support exchanges as a linked return + new sale with price difference calculation.
- **FR-024**: System MUST provide a real-time dashboard with today's sales, transactions, average ticket, top products, and payment method distribution.
- **FR-025**: System MUST generate reports for configurable date ranges: sales, product performance, GST summary (GSTR-1 format), inventory valuation, and cashier summary.
- **FR-026**: System MUST support report export to spreadsheet and PDF formats.
- **FR-027**: System MUST support cashier shift management: open with cash count, close with cash count, and generate daily closing reports.
- **FR-028**: System MUST maintain an audit trail for all critical actions (sales, refunds, discounts, inventory adjustments, user changes).
- **FR-029**: System MUST support tenant registration with business name, address, and GSTIN.
- **FR-030**: System MUST provide a separate platform admin interface for managing tenants and admin users.
- **FR-031**: System MUST support barcode generation (Code-128 / EAN-13) for products.
- **FR-032**: All user-facing text MUST be served via translation keys supporting configurable language display per tenant.

### Key Entities

- **Tenant**: A registered business using the platform. Key attributes: business name, address, GSTIN, state code, settings, subscription status.
- **TenantUser**: Staff member belonging to a tenant. Attributes: name, phone, password (hashed), role (owner/manager/cashier), active status.
- **AdminUser**: Platform administrator. Attributes: name, credentials, role (admin/sales/support).
- **Product**: Item in the catalog. Attributes: name, SKU, barcode, HSN/SAC code, selling price, cost price, tax rate, category, images, active status. Belongs to a Tenant.
- **ProductCategory**: Hierarchical grouping. Self-referencing parent-child relationship. Belongs to a Tenant.
- **ProductVariant**: Size/color/style variation of a product with independent price and stock.
- **Inventory**: Stock level per product/variant. Attributes: quantity, low-stock threshold, last updated.
- **Customer**: Buyer profile. Attributes: name, phone, email, address, notes, credit balance. Belongs to a Tenant.
- **Sale**: Completed transaction header. Attributes: invoice number, date, cashier, customer (optional), subtotal, discount, tax, total, payment status. Belongs to a Tenant.
- **SaleItem**: Line item in a sale. Attributes: product, variant, quantity, unit price, discount, tax amount, line total.
- **Payment**: Payment record for a sale. Supports multiple payments per sale. Attributes: method (cash/UPI/card), amount, reference number, change given.
- **TaxConfig**: Tax rate configuration per HSN/SAC code. Attributes: HSN code, CGST rate, SGST rate, IGST rate.
- **Invoice**: Generated invoice linked to a sale. Attributes: invoice number (auto-increment per tenant per FY), PDF path, thermal format data, GST details.
- **Refund**: Return/refund record. Attributes: original sale, returned items, refund amount, refund method, approved by, reason.
- **Shift**: Cashier shift. Attributes: cashier, open time, close time, opening cash, closing cash, expected cash, discrepancy.
- **TenantEvent / AdminEvent**: Audit log entries. Attributes: actor, action, target entity, details, timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A cashier can complete a standard sale (scan 5 items, apply discount, accept payment, print receipt) in under 60 seconds.
- **SC-002**: Product search by barcode, SKU, or name returns results within 1 second.
- **SC-003**: System supports at least 10 concurrent billing terminals per tenant without noticeable slowdown.
- **SC-004**: GST calculations on invoices match manual calculations with 100% accuracy (zero tolerance for tax errors).
- **SC-005**: 95% of new cashiers can complete their first sale without assistance after a 10-minute orientation.
- **SC-006**: Daily closing reports reconcile cash-in-drawer within Rs. 1 of expected amount (excluding human counting errors).
- **SC-007**: GST summary reports match the sum of individual invoices with 100% accuracy for GSTR-1 filing.
- **SC-008**: System remains responsive during an 8-hour continuous shift without requiring page refresh or re-login (session persistence).
- **SC-009**: Report generation for a month's data (up to 10,000 transactions) completes within 5 seconds.
- **SC-010**: All critical business actions (sales, refunds, adjustments) are traceable to a specific user and timestamp in the audit trail.

## Assumptions

- Target users are retail store staff (cashiers, managers, owners) in India who are familiar with basic computer/tablet operation.
- All tenants operate within India; GST compliance follows Indian tax law (CGST, SGST, IGST, HSN/SAC codes).
- The system will initially run on connected devices (desktop, laptop, tablet with browser). Offline mode is out of scope for Phase 1.
- Payment verification for UPI and card is manual in Phase 1 (cashier confirms payment received). Auto-verification is Phase 2.
- Thermal printing uses browser-based printing (window.print with thermal CSS) in Phase 1. Direct ESC/POS integration is Phase 2.
- The platform starts with a single-store model per tenant. Multi-branch support is Phase 2.
- The admin panel supports basic tenant CRUD and platform metrics. Advanced SaaS billing and subscription management is Phase 3.
- Product images are stored locally on the server. Cloud storage migration is a future enhancement.
- The default language is English. Regional language support (Hindi, Tamil, etc.) is planned per the i18n constitution principle, with translation infrastructure in place from Phase 1.
- Phone number is the primary login identifier for tenant users (common in Indian retail).
- Financial year follows the Indian format: April 1 to March 31.
