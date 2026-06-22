# Feature Specification: Phase 2 Enhancements

**Feature Branch**: `002-phase2-enhancements`

**Created**: 2026-05-14

**Status**: Draft

**Input**: User description: "Phase 2 enhancements building on the completed Phase 1 MVP: offline POS mode with sync, automatic payment verification for UPI/card, direct ESC/POS thermal printer integration, multi-branch store support per tenant, and cloud storage for product images."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Multi-Branch Store Management (Priority: P1)

A business owner who operates multiple retail locations (branches) under a single business entity manages all branches from one tenant account. They create branches with distinct names, addresses, and contact details. Each branch has its own inventory, staff, shift schedules, and sales data. The owner views consolidated reports across all branches or drills down into individual branch performance. Managers are assigned to specific branches, while the owner has cross-branch visibility. Products and categories are shared across branches (central catalog), but stock levels are tracked independently per branch. Inter-branch stock transfers allow moving inventory between locations with full audit trails.

**Why this priority**: Multi-branch is the most impactful Phase 2 feature because it unlocks growth for existing tenants. A retailer expanding from 1 to 3 stores cannot use the system without this. It also affects the data model fundamentally — every other Phase 2 feature must work within a multi-branch context.

**Independent Test**: Can be tested by creating a tenant with 2 branches, assigning staff to each, making sales at both, transferring stock between them, and verifying consolidated and per-branch reports.

**Acceptance Scenarios**:

1. **Given** an owner has a tenant account, **When** they create a new branch with name "Downtown Store" and address, **Then** the branch appears in their branch list and can be selected as the active branch.
2. **Given** two branches exist, **When** a cashier logs in and selects "Mall Outlet" branch, **Then** they see only the inventory, shifts, and sales for that branch.
3. **Given** "Downtown Store" has 100 units of Product A and "Mall Outlet" has 20 units, **When** the owner initiates a stock transfer of 30 units from Downtown to Mall, **Then** Downtown shows 70 units, Mall shows 50 units, and the transfer is logged with timestamp, user, and reason.
4. **Given** sales have occurred at both branches today, **When** the owner views the consolidated dashboard, **Then** total sales, transaction count, and top products reflect data from all branches combined.
5. **Given** a manager is assigned to "Downtown Store" only, **When** they log in, **Then** they cannot view or modify data for "Mall Outlet."
6. **Given** a new product is added to the central catalog, **When** viewing inventory at any branch, **Then** the product appears with zero stock at each branch until stock is added.

---

### User Story 2 - Offline POS Mode with Background Sync (Priority: P2)

Offline mode is a tenant-level feature that must be explicitly enabled by the owner in tenant settings (disabled by default). Once enabled, a cashier at a retail store continues to process sales even when the internet connection drops or the server becomes temporarily unreachable. The POS terminal detects connectivity loss and switches to offline mode automatically. In offline mode, the cashier can search products (from a locally cached catalog), add items to the cart, apply discounts within pre-approved limits, accept cash payments, and generate receipts with a temporary invoice number. When connectivity is restored, all offline transactions sync automatically to the server in chronological order. Conflicts (e.g., insufficient stock discovered after sync) are flagged for manager review rather than blocking the sync. The cashier is notified of sync status throughout. When offline mode is disabled for a tenant, the POS shows an error screen when connectivity is lost and does not allow any sales until connectivity is restored.

**Why this priority**: Internet reliability in Indian retail locations is inconsistent. A POS that stops working during connectivity drops directly loses revenue. Offline mode is the most requested feature by retailers after the MVP launch.

**Independent Test**: Can be tested by simulating network disconnection, completing 3 sales offline, restoring connectivity, and verifying all transactions sync correctly with proper invoice numbers assigned.

**Acceptance Scenarios**:

1. **Given** the POS terminal is online and functioning, **When** network connectivity is lost, **Then** the terminal switches to offline mode within 5 seconds with a visible indicator showing "Offline" status.
2. **Given** the terminal is offline, **When** the cashier searches for a product by name or barcode, **Then** results are returned from the locally cached product catalog.
3. **Given** the terminal is offline, **When** the cashier completes a cash sale, **Then** a receipt is generated with a temporary invoice number (prefixed "OFFLINE-") and the transaction is stored locally.
4. **Given** 5 offline transactions exist and connectivity is restored, **When** sync begins, **Then** all 5 transactions are uploaded in chronological order, each receiving a permanent server-assigned invoice number, and the cashier sees a "Synced 5/5" notification.
5. **Given** an offline sale consumed the last 3 units of a product, but another branch also sold 2 of those units during the same period, **When** sync occurs and stock goes negative, **Then** the sale still syncs successfully but a "Stock Conflict" alert is created for manager review.
6. **Given** the terminal is offline, **When** a cashier attempts a UPI or card payment, **Then** the system shows a message that only cash payments are available in offline mode.
7. **Given** the terminal has been offline for over 24 hours, **When** the cashier opens the POS, **Then** a warning is displayed advising that the product catalog may be outdated and suggesting a manual refresh when connectivity returns.
8. **Given** the owner has set the maximum offline duration to 48 hours, **When** a terminal has been offline for 49 hours, **Then** new sales are blocked with a message instructing the cashier to restore connectivity and sync before continuing.
9. **Given** offline mode is disabled for the tenant (default), **When** the POS terminal loses connectivity, **Then** the system shows a "No Connection" error screen and blocks all sales until connectivity is restored.
10. **Given** an owner navigates to tenant settings, **When** they enable the "Offline Mode" toggle, **Then** the offline infrastructure (catalog caching, service worker, local transaction storage) is activated for all terminals of that tenant.

---

### User Story 3 - Direct ESC/POS Thermal Printer Integration (Priority: P3)

A store cashier prints receipts directly to a connected thermal printer (USB or network) without relying on the browser print dialog. The system connects to the printer, sends ESC/POS formatted commands, and the receipt prints immediately after a sale is completed. The receipt includes the business header, itemized list with quantities and prices, tax breakup (CGST/SGST/IGST), payment details, and a barcode or QR code for the invoice number. The store owner configures printer settings (connection type, paper width, printer model) from the settings page. Automatic printing can be enabled or disabled per terminal.

**Why this priority**: Browser-based printing (Phase 1) requires manual interaction with the print dialog, slowing down checkout. Direct printing is a significant UX improvement for high-volume stores and a standard expectation for POS systems.

**Independent Test**: Can be tested by configuring a thermal printer, completing a sale, and verifying the receipt prints automatically with correct formatting, tax details, and barcode.

**Acceptance Scenarios**:

1. **Given** a USB thermal printer is connected, **When** the owner navigates to printer settings, **Then** they can select the printer, configure paper width (58mm or 80mm), and test print a sample receipt.
2. **Given** auto-print is enabled and a sale is completed, **When** the payment is confirmed, **Then** the receipt prints automatically on the configured printer without any browser dialog.
3. **Given** the receipt is printed, **When** examining the output, **Then** it includes: business name, address, GSTIN, invoice number, date/time, itemized list, tax breakup, payment method, and a barcode encoding the invoice number.
4. **Given** a network printer is configured at IP 192.168.1.100, **When** a sale is completed, **Then** the receipt is sent to the network printer and prints successfully.
5. **Given** the configured printer is disconnected, **When** a sale is completed, **Then** the system shows a printer error notification and offers to save the receipt for later printing, without blocking the sale.
6. **Given** a receipt has been printed, **When** the cashier clicks "Reprint" on a past sale, **Then** the receipt is sent to the printer again.

---

### User Story 4 - Automatic Payment Verification (Priority: P4)

When a customer pays via UPI (using a QR code displayed on the POS screen), the system automatically detects the payment through integration with a payment gateway. The cashier no longer needs to manually confirm that payment was received. For card payments, the system integrates with a card terminal to receive payment confirmation. The sale is automatically completed once payment is verified. If payment is not verified within a configurable timeout, the cashier is prompted to either retry, switch to manual verification, or cancel the sale.

**Why this priority**: Manual payment verification (Phase 1) is error-prone and slows down checkout. Auto-verification reduces cashier cognitive load and prevents fraud (marking unpaid sales as paid). However, it requires third-party integrations that add complexity.

**Independent Test**: Can be tested by initiating a UPI payment, completing payment on a test phone, and verifying the POS automatically detects the payment and completes the sale.

**Acceptance Scenarios**:

1. **Given** a sale total of Rs. 500, **When** the cashier selects UPI payment, **Then** a dynamic QR code is displayed on the POS screen encoding the payment amount and merchant details.
2. **Given** a QR code is displayed, **When** the customer scans and completes payment via their UPI app, **Then** the POS receives a payment confirmation within 10 seconds and automatically marks the sale as complete.
3. **Given** a UPI payment is pending, **When** 120 seconds pass without confirmation, **Then** the cashier sees options: "Check Again," "Manual Verify," or "Cancel Payment."
4. **Given** a card terminal is configured, **When** the cashier selects card payment and the customer taps/inserts their card, **Then** the terminal sends a success/failure response to the POS, and the sale is completed or the cashier is notified of failure.
5. **Given** auto-verification is enabled, **When** a payment fails (insufficient funds, timeout), **Then** the cashier receives a clear error message with the failure reason and can retry or choose another payment method.
6. **Given** the payment gateway is unreachable, **When** the cashier selects UPI payment, **Then** the system falls back to manual verification mode with a notification explaining why auto-verification is unavailable.

---

### User Story 5 - Cloud Storage for Product Images (Priority: P5)

Product images uploaded by store managers are stored in cloud storage instead of the local server filesystem. Images are served via a CDN for fast loading across all branches and devices. When a manager uploads a product image, it is processed (resized, thumbnail generated) and uploaded to cloud storage. Existing images from Phase 1 (local storage) are migrated to cloud storage. The system handles upload failures gracefully, with retry logic and fallback to local storage if cloud is unavailable.

**Why this priority**: Local image storage (Phase 1) doesn't scale for multi-branch deployments and creates a single point of failure. Cloud storage is necessary infrastructure for growth but has the least direct impact on daily cashier workflows.

**Independent Test**: Can be tested by uploading a product image, verifying it's stored in cloud storage, accessible via CDN URL, and displays correctly across different branches.

**Acceptance Scenarios**:

1. **Given** a manager uploads a product image, **When** the upload completes, **Then** the image is stored in cloud storage and accessible via a CDN URL.
2. **Given** an image is uploaded, **When** viewing the product in the catalog, **Then** the image loads from the CDN with a thumbnail version for list views and full-size for detail views.
3. **Given** 50 products have images stored locally from Phase 1, **When** the migration tool is run, **Then** all 50 images are uploaded to cloud storage, URLs are updated in the database, and local files are archived.
4. **Given** cloud storage is temporarily unavailable, **When** a manager uploads an image, **Then** the image is saved locally as a fallback and automatically uploaded to cloud storage when it becomes available.
5. **Given** a product image exists in cloud storage, **When** the manager deletes the product or replaces the image, **Then** the old image is removed from cloud storage to avoid orphaned files.
6. **Given** images are served via CDN, **When** loading the product catalog page with 50 products, **Then** all thumbnails load within 2 seconds.

---

### User Story 6 - Regional Language Support (Priority: P6)

A store owner configures their preferred language from a list of supported Indian languages (Hindi, Tamil, Telugu, Kannada, Marathi, Bengali, Gujarati) in addition to the default English. Once set, all UI text — labels, buttons, menus, error messages, and reports — displays in the selected language. Individual staff members can override the tenant default with their personal language preference. Invoices and receipts are generated in the tenant's configured language so that customers receive documents they can read. The language can be switched at any time via a toggle in the navigation bar without requiring a page reload.

**Why this priority**: The i18n infrastructure (react-i18next, translation keys, locale-aware formatters) was built into Phase 1. Regional language support activates this infrastructure with actual translations. It's lower priority than operational features (multi-branch, offline, printing, payments) but important for user adoption in non-English-speaking regions.

**Independent Test**: Can be tested by setting the tenant language to Hindi, navigating all major pages, verifying all text displays in Hindi, generating an invoice in Hindi, and switching back to English.

**Acceptance Scenarios**:

1. **Given** an owner navigates to settings, **When** they select "Hindi" as the tenant language, **Then** all UI text across the application displays in Hindi for all users of that tenant.
2. **Given** the tenant language is Hindi, **When** a cashier sets their personal preference to Tamil, **Then** the cashier sees the UI in Tamil while other staff continue to see Hindi.
3. **Given** the tenant language is Kannada, **When** a sale is completed, **Then** the generated invoice (PDF and thermal receipt) displays all text — headers, labels, item descriptions — in Kannada.
4. **Given** the language is set to Telugu, **When** the user clicks the language toggle in the nav bar, **Then** a dropdown shows all available languages and switching to English takes effect immediately without a page reload.
5. **Given** a new translation key is added for a feature, **When** the active language is Bengali but the Bengali translation is missing for that key, **Then** the English fallback text is displayed (never a raw translation key).
6. **Given** a date, currency, or number value is displayed, **When** the language is Marathi, **Then** the formatting follows Marathi locale conventions (e.g., Indian numbering system with lakhs/crores).

---

### Edge Cases

- What happens when an offline terminal syncs transactions but the branch it belongs to has been deactivated?
- How does the system handle a stock transfer that is initiated but the receiving branch goes offline before confirming receipt?
- What happens when two branches simultaneously transfer stock of the same product to each other?
- How does the system handle invoice numbering conflicts when multiple offline terminals come online simultaneously?
- What happens when a printer runs out of paper mid-receipt?
- How does the system handle a UPI payment that is confirmed by the gateway but the POS has moved on to the next customer?
- What happens when a product image exceeds the maximum file size during cloud upload?
- How does the system handle a branch that has been offline for a week and has an outdated product catalog with deleted products?
- How does the system handle invoice generation when the selected language uses a non-Latin script (Devanagari, Tamil, etc.) on thermal printers with limited character sets?
- What happens when a translation file is corrupted or fails to load?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support multiple branches per tenant, each with its own address, contact details, staff assignments, inventory levels, and sales data.
- **FR-002**: System MUST maintain a central product catalog shared across all branches, with independent stock tracking per branch.
- **FR-003**: System MUST support inter-branch stock transfers with quantity, source branch, destination branch, reason, and full audit trail.
- **FR-004**: System MUST provide consolidated reporting across all branches and per-branch drill-down for owners.
- **FR-005**: System MUST assign each manager and cashier to exactly one branch and restrict their access to that branch only. Only the owner role has cross-branch access.
- **FR-006**: System MUST detect network connectivity changes and switch between online and offline modes automatically, but ONLY when offline mode is enabled for the tenant. Offline mode is disabled by default and must be explicitly enabled by the owner in tenant settings.
- **FR-006a**: When offline mode is disabled and connectivity is lost, the system MUST display a "No Connection" error screen and block all sales until connectivity is restored.
- **FR-007**: System MUST cache the product catalog, tax configurations, and tenant settings locally for offline access.
- **FR-008**: System MUST store offline transactions locally and sync them to the server when connectivity is restored, in chronological order.
- **FR-009**: System MUST assign temporary invoice numbers to offline transactions and replace them with permanent server-assigned numbers after sync. Invoice number sequences are maintained per branch (e.g., `BR01/2026-27/0001`), not per tenant.
- **FR-010**: System MUST restrict offline payments to cash only and display a clear message when other methods are attempted.
- **FR-010a**: System MUST enforce a tenant-configurable maximum discount percentage for offline mode. Discounts above this limit are blocked offline. No manager approval workflow is available offline.
- **FR-011**: System MUST flag stock conflicts discovered during offline sync for manager review without blocking the sync.
- **FR-011a**: System MUST allow the tenant owner to configure a maximum offline duration, after which new sales are blocked until the terminal syncs. Escalating warnings are shown as the limit approaches.
- **FR-012**: System MUST support direct ESC/POS command generation for thermal printers (USB and network connected).
- **FR-013**: System MUST support configurable printer settings per terminal: connection type (USB/network), paper width (58mm/80mm), and auto-print toggle.
- **FR-014**: System MUST print receipts automatically after sale completion when auto-print is enabled, without browser print dialog.
- **FR-015**: System MUST handle printer errors gracefully, notifying the user and offering to queue receipts for later printing without blocking sales.
- **FR-016**: System MUST generate dynamic UPI QR codes encoding payment amount and merchant details for each transaction.
- **FR-017**: System MUST listen for payment gateway callbacks to automatically verify UPI payments and complete sales.
- **FR-018**: System MUST support card terminal integration for receiving payment success/failure responses.
- **FR-019**: System MUST implement a configurable payment verification timeout with options to retry, manually verify, or cancel.
- **FR-020**: System MUST fall back to manual payment verification when the payment gateway is unreachable.
- **FR-021**: System MUST store product images in cloud storage and serve them via CDN.
- **FR-022**: System MUST process uploaded images (resize, generate thumbnails) before storing in cloud storage.
- **FR-023**: System MUST provide a migration tool to move existing local images to cloud storage and update database references.
- **FR-024**: System MUST fall back to local image storage when cloud storage is unavailable, with automatic retry upload when restored.
- **FR-025**: System MUST clean up orphaned images from cloud storage when products are deleted or images are replaced.
- **FR-026**: System MUST provide translation files for Hindi, Tamil, Telugu, Kannada, Marathi, Bengali, and Gujarati covering all UI text.
- **FR-027**: System MUST allow the tenant owner to set a default display language for the tenant, and individual users to override with a personal language preference.
- **FR-028**: System MUST generate invoices and thermal receipts in the tenant's configured language, including headers, labels, and formatting.
- **FR-029**: System MUST provide a language toggle in the navigation bar that switches the UI language immediately without requiring a page reload.
- **FR-030**: System MUST format dates, numbers, and currency values according to the selected locale conventions (Indian numbering system with lakhs/crores where applicable).
- **FR-031**: System MUST fall back to English when a translation key is missing in the selected language. Raw translation keys MUST never be displayed to users.

### Key Entities

- **Branch**: A physical store location belonging to a tenant. Attributes: name, address, phone, email, manager, active status. Each branch has independent inventory, shifts, and sales.
- **StockTransfer**: Record of inventory movement between branches. Attributes: source branch, destination branch, product/variant, quantity, reason, initiated by, timestamp. Transfers are instant — stock is moved immediately upon initiation with no confirmation step.
- **OfflineTransaction**: Locally stored sale awaiting sync. Attributes: temporary invoice number, sale data (items, payments, customer), created timestamp, sync status (pending/synced/conflict), sync timestamp.
- **SyncConflict**: Record of a conflict discovered during offline sync. Attributes: offline transaction, conflict type (stock negative, product deleted, price changed), resolution status, resolved by.
- **PrinterConfig**: Terminal-specific printer configuration. Attributes: terminal identifier, connection type (USB/network), network address, paper width, auto-print enabled, printer model.
- **PrintQueue**: Queue of receipts waiting to be printed. Attributes: sale ID, receipt data, status (pending/printed/failed), retry count, error message.
- **PaymentGatewayConfig**: Tenant-level payment gateway settings. Attributes: gateway provider, merchant ID, API credentials, UPI VPA, webhook URL, active status.
- **PaymentVerification**: Record of automatic payment verification. Attributes: sale ID, payment method, gateway transaction ID, verification status (pending/verified/failed/timeout), amount, timestamp.
- **CloudImage**: Cloud-stored image reference. Attributes: product ID, CDN URL, thumbnail URL, storage key, file size, upload status, original local path (for migration tracking).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Tenants can operate up to 5 branches under a single account with independent inventory and consolidated reporting.
- **SC-002**: Inter-branch stock transfers complete and reflect in both branches' inventory within 30 seconds.
- **SC-003**: Cashiers can complete sales in offline mode with zero interruption — no visible delay compared to online mode for cash transactions.
- **SC-004**: Offline transactions sync successfully within 60 seconds of connectivity restoration for up to 100 queued transactions.
- **SC-005**: 99% of offline transactions sync without conflicts under normal operating conditions.
- **SC-006**: Receipts print on thermal printers within 3 seconds of sale completion, without any manual interaction.
- **SC-007**: Printer failures do not block or delay the next sale — the cashier can continue immediately.
- **SC-008**: UPI payments are automatically verified within 15 seconds of the customer completing payment in 95% of cases.
- **SC-009**: Payment verification timeout and fallback flows complete without cashier confusion or sale data loss.
- **SC-010**: Product images load from CDN within 1 second for 95% of requests.
- **SC-011**: Image migration from local storage to cloud completes for 1,000 images within 30 minutes with zero data loss.
- **SC-012**: The system handles branch-level access control with zero unauthorized cross-branch data access.
- **SC-013**: All major pages display correctly in all 8 supported languages with no raw translation keys visible.
- **SC-014**: Language switching via the toggle takes effect within 1 second without a page reload.
- **SC-015**: Invoices generated in regional languages display all text correctly in PDF format with proper Unicode rendering.

## Clarifications

### Session 2026-05-14

- Q: Can staff be assigned to multiple branches or one only? → A: Single-branch assignment. Each staff member (manager, cashier) is assigned to exactly one branch. Only the owner has cross-branch access.
- Q: Should stock transfers require receiving confirmation (two-step) or be instant? → A: Instant. Transfers take effect immediately upon initiation — no receiving confirmation step needed.
- Q: Should there be a hard limit on offline duration before blocking sales? → A: Configurable per tenant. The owner sets the maximum offline duration in tenant settings. Sales are blocked after that limit until sync completes.
- Q: Should invoice numbers be per-branch or shared per-tenant? → A: Per-branch. Each branch has its own invoice number sequence (e.g., `BR01/2026-27/0001`), aligning with GST guidelines for distinct series per place of business.
- Q: How should offline discount limits work? → A: Pre-set max percentage. The owner configures a maximum discount percentage allowed in offline mode (e.g., 10%). Cashiers can apply discounts up to that limit without manager approval. Discounts above the limit are blocked offline.
- Q: Should offline mode be enabled by default? → A: No. Offline mode is disabled by default and must be explicitly enabled per tenant by the owner in settings. When disabled, the POS blocks sales on connectivity loss.

## Assumptions

- Phase 1 MVP is fully implemented and stable. All Phase 2 features build on the existing codebase and data model.
- Multi-branch support requires data model changes to add branch scoping to sales, inventory, shifts, and related entities.
- Offline mode stores data locally on the device for persistence across browser sessions. Background sync handles uploading when connectivity returns.
- Offline mode supports cash payments only. UPI and card payments require connectivity.
- The product catalog is synced to the local cache periodically (every 15 minutes when online) and on explicit user request.
- Printer integration supports both USB-connected and network-connected thermal printers. The specific communication method will be determined during planning.
- Payment gateway integration will use a single provider initially with a provider-agnostic abstraction layer for future expansion.
- UPI QR codes follow the standard UPI specification with payment amount pre-filled.
- Cloud storage uses an object storage service with a CDN in front for fast image delivery.
- Image migration is a one-time operation that can be run during a maintenance window. It is idempotent and safe to re-run.
- The existing single-store model is treated as a single-branch setup during migration — no data loss for Phase 1 tenants.
- Card terminal integration is limited to popular standalone terminal models. Specific model support will be confirmed during planning.
- Phase 1 i18n infrastructure (react-i18next, namespaced translation keys, locale-aware formatters) is already in place with English translations. Phase 2 adds the actual regional language translation files and UI language selection.
- Translation files are JSON, one file per namespace per locale, following the Phase 1 convention.
- RTL support for Urdu is deferred unless explicitly requested. All 8 target languages (English + 7 regional) use LTR scripts.
- Thermal printers may have limited Unicode support. Receipts in non-Latin scripts may require image-mode printing for correct rendering on hardware that doesn't support the character set natively.
