# Research: Core POS System (Phase 1 MVP)

**Phase**: 0 — Pre-Design Research
**Branch**: `001-core-pos-system`
**Date**: 2026-05-14
**Status**: Complete

## Overview

This document records the technology decisions and rationale for the OpenVyapar MVP. Because the SPEC.md was written with explicit technology selections, Phase 0 contains no true unknowns to resolve. The purpose of this document is to record each decision with its justification and the alternatives that were evaluated and rejected, so future contributors understand the reasoning behind the chosen stack.

---

## Architecture

### Monorepo with pnpm Workspaces

**Decision**: Single Git repository with pnpm workspaces containing four packages: `packages/backend`, `packages/frontend`, `packages/admin-frontend`, and `e2e/`.

**Rationale**: The POS system has tightly coupled contracts between backend and frontends (shared API types, shared constants). A monorepo allows atomic commits across packages when contracts change, eliminates version-skew between consumer and producer, and simplifies local development with a single `pnpm install` at the root. pnpm is significantly faster than npm for monorepos, uses a content-addressable store that saves disk space, and enforces strict dependency isolation (no phantom dependencies). The `pnpm-workspace.yaml` config is minimal.

**Alternatives Considered**:
- **NPM Workspaces**: Evaluated as the zero-dependency option built into Node.js. Rejected in favor of pnpm because npm workspaces are slower for installs, use more disk space (flat node_modules), and allow phantom dependency access which can mask missing declarations in package.json.
- **Polyrepo (separate Git repos per package)**: Rejected because cross-repo changes require coordinated PRs, dependency version synchronization is manual, and local development requires linking packages or running multiple repositories simultaneously.
- **Turborepo / Nx**: Evaluated as build orchestration layers. Rejected for Phase 1 because the overhead of configuring a build graph and caching is not justified at this scale.
- **Lerna**: Considered for workspace management. Rejected as largely superseded by native workspace support in pnpm/npm.

---

### Dual-API Pattern (Port 4000 + Port 5001)

**Decision**: Two separate Express servers — a tenant API on port 4000 and a platform admin API on port 5001. Both run in the same backend package but are mounted as independent Express applications.

**Rationale**: Security isolation is the primary driver. Tenant endpoints and admin endpoints have fundamentally different authentication schemes and trust boundaries. Running them as separate servers means a misconfigured CORS policy or auth middleware on the tenant API cannot accidentally expose admin routes. Nginx proxies each port to the appropriate frontend. The separation also makes the distinction between tenant-scoped and platform-scoped operations explicit in the codebase.

**Alternatives Considered**:
- **Single API with route prefix separation** (`/api/tenant/...` and `/api/admin/...`): Rejected because a single auth middleware stack makes it easier to introduce a privilege escalation bug. Separate servers enforce the boundary at the process/port level.
- **Fully separate backend services (microservices)**: Rejected as over-engineering for Phase 1. Both APIs share the same database and the same business logic layer. Splitting into two deployable services would require inter-service communication for shared operations. A single backend process with two Express app instances achieves the same isolation with none of the operational complexity.

---

### Multi-Tenant Isolation by `tenantId`

**Decision**: All tenant-scoped tables include a `tenantId` column. Every query in the tenant API includes a `WHERE tenantId = :tenantId` clause derived from the authenticated JWT. No row-level security (RLS) is applied in the database layer in Phase 1.

**Rationale**: Application-level `tenantId` filtering is simpler to implement and debug than PostgreSQL RLS for Phase 1. With TypeScript strict mode and a consistent service layer pattern, the risk of forgetting the `tenantId` filter is manageable via code review. The approach is well-understood and requires no PostgreSQL-specific expertise.

**Alternatives Considered**:
- **PostgreSQL Row-Level Security (RLS)**: Evaluated as a stronger isolation mechanism enforced at the database level. Rejected for Phase 1 because it requires setting `app.current_tenant_id` on every connection, complicates connection pooling, and adds a learning curve. The spec notes RLS as a future enhancement as the schema matures.
- **Separate schema per tenant**: Rejected because dynamic schema creation complicates migrations and connection management significantly. Not viable at SaaS scale.
- **Separate database per tenant**: Rejected for the same reasons as separate schemas, with additional operational cost.

---

## Backend

### Node.js >= 20 with TypeScript (Strict Mode)

**Decision**: Backend is written in TypeScript with `strict: true`. Node.js version is pinned to >= 20 (LTS).

**Rationale**: TypeScript strict mode catches null/undefined errors, incorrect function signatures, and type mismatches at compile time — critical for a system handling financial calculations. Node.js 20 is the current LTS with native `fetch`, improved performance, and stable ESM support.

**Alternatives Considered**:
- **Plain JavaScript for backend**: Rejected. The backend handles business logic for tax calculations, invoice numbering, and inventory mutations where silent type errors have direct financial impact. TypeScript strict mode is a non-negotiable safety net.
- **Go / Python / Java**: Rejected in favour of JavaScript/TypeScript to enable code sharing between backend and E2E tooling, and to align with the existing boutique-app reference codebase.
- **Bun / Deno**: Rejected because the ecosystem maturity for production use is not yet equivalent to Node.js, and Docker deployment patterns for Node.js are well-established.

---

### Express over Fastify

**Decision**: Express 4.x is the HTTP framework for both the tenant API and the admin API.

**Rationale**: Express has the largest middleware ecosystem and is the most familiar framework for the team. The existing boutique-app reference implementation uses Express, so patterns and conventions can be carried over directly. Performance difference between Express and Fastify is not a bottleneck for this workload (a multi-tenant POS handling hundreds of requests per minute, not millions).

**Alternatives Considered**:
- **Fastify**: Evaluated for its improved performance and built-in JSON schema validation. Rejected because the team's existing knowledge base is Express-centric, and the performance advantage is not meaningful at POS scale. Schema validation will be handled at the service layer with TypeScript types.
- **NestJS**: Evaluated as a structured framework with built-in dependency injection and module system. Rejected because it introduces significant boilerplate and a heavy abstraction layer that would slow initial development velocity without proportional benefit.
- **Hono**: Considered for its lightweight design. Rejected due to relative immaturity and smaller ecosystem compared to Express.

---

## Frontend

### React 18 with Vite 6

**Decision**: Both `packages/frontend` (tenant POS) and `packages/admin-frontend` (platform admin) use React 18 with Vite 6 as the build tool.

**Rationale**: React 18 provides concurrent rendering features and a mature ecosystem. Vite 6 delivers fast HMR and optimised production builds with minimal configuration. The combination is the current industry standard for React applications.

**Alternatives Considered**:
- **Next.js**: Evaluated for SSR and file-based routing. Rejected because the POS is a session-authenticated SPA where SSR provides no SEO benefit, and the file-based routing and server component model adds complexity without value.
- **Remix**: Same reasoning as Next.js rejection.
- **Create React App**: Deprecated; Vite is the established replacement.

---

### TypeScript for All Packages (Backend + Frontends)

**Decision**: All packages (`packages/backend`, `packages/frontend`, `packages/admin-frontend`) use TypeScript with strict mode enabled. Frontend files use `.tsx` extension.

**Rationale**: The constitution mandates TypeScript strict mode for all public APIs and type definitions. With the i18n requirement (all UI text via translation keys), TypeScript provides type-safe key lookups that catch missing/misspelled translation keys at compile time. Shared types between backend and frontend (API response shapes, entity types) benefit from a consistent type system across the monorepo. Vite handles TypeScript compilation with negligible overhead — no dev velocity penalty. Zod schemas on the backend provide runtime validation that infers TypeScript types, so the frontend can import the same types for API calls.

**Alternatives Considered**:
- **JavaScript/JSX for frontends**: Originally specified in SPEC.md for faster UI iteration. Reconsidered and rejected because: (1) the i18n constitution principle requires type-safe translation key enforcement, (2) shared API types across packages are cleaner with TypeScript everywhere, (3) Vite's fast TS compilation eliminates the DX cost argument.

---

### Reactstrap (Bootstrap 5) over MUI / Ant Design

**Decision**: Reactstrap is the component library for both frontends. It wraps Bootstrap 5 and provides React components for the standard Bootstrap component set.

**Rationale**: Bootstrap-based UIs are widely understood by developers and designers. Reactstrap is lightweight compared to Material UI or Ant Design — it does not impose its own design language beyond Bootstrap conventions. The bundle footprint is smaller, which is relevant given the constitution's 200KB gzipped per-route budget. The POS UI uses standard patterns (tables, forms, modals, buttons) that Bootstrap covers completely.

**Alternatives Considered**:
- **Material UI (MUI)**: Evaluated for its comprehensive component set and theming system. Rejected because it imposes Google's Material Design language, has a significantly larger bundle size, and the theming overhead is not justified for a utilitarian POS interface.
- **Ant Design**: Evaluated for its data-dense table and form components which are relevant for POS. Rejected due to its large bundle size and the fact that the default Ant Design aesthetic requires significant customization to match a retail POS context.
- **Tailwind CSS with Headless UI**: Evaluated for maximum flexibility. Rejected because it requires building all components from scratch, which slows initial development and increases the surface area for UX inconsistency.
- **Shadcn/ui**: Considered as a composable component library. Rejected due to relatively recent maturity and the team's stronger familiarity with Bootstrap patterns.

---

### React Context for State Management

**Decision**: React Context API with `useReducer` is used for global state (auth session, cart, active shift). No external state management library is introduced.

**Rationale**: A POS frontend has limited global state needs: the authenticated user, the current cart, and the active shift. React Context covers these use cases without adding a dependency. The constitution mandates that no library should be added when a simple implementation suffices.

**Alternatives Considered**:
- **Redux Toolkit**: Evaluated for predictable state management. Rejected as over-engineering for the scope of global state in this application.
- **Zustand**: Evaluated as a lightweight alternative to Redux. Rejected in favour of zero-dependency React Context given the limited state surface.
- **Jotai / Recoil**: Rejected for the same reason as Zustand — the additional dependency is not justified.

---

### React Router 6

**Decision**: React Router 6 handles client-side routing in both frontend packages.

**Rationale**: React Router 6 is the standard routing solution for React SPAs. The `<Routes>` and `<Outlet>` model maps cleanly to the nested layout structure of a POS (auth wrapper > dashboard layout > feature pages). RBAC route guards are implemented as wrapper components around `<Outlet>`.

**Alternatives Considered**: No meaningful alternatives for client-side routing in a React SPA without switching to a meta-framework (already rejected above).

---

### FontAwesome for Icons

**Decision**: FontAwesome Free icon set provides all iconography for the POS UI.

**Rationale**: FontAwesome Free covers the full icon vocabulary needed for a POS (cart, product, user, settings, printer, search, etc.). It integrates directly with React via `@fortawesome/react-fontawesome`. It is already a common choice in Bootstrap-based projects.

**Alternatives Considered**:
- **Lucide React**: Considered as a lighter alternative. Not chosen because the team's existing familiarity is with FontAwesome.
- **Bootstrap Icons**: Considered as the natural companion to Bootstrap/Reactstrap. Viable alternative but FontAwesome provides broader icon coverage.

---

### Zod for Request Validation

**Decision**: Zod is used for all request body/query validation in the backend. Each endpoint defines a Zod schema that validates input and infers the TypeScript type from the same definition.

**Rationale**: Zod provides runtime validation + TypeScript type inference from a single schema, eliminating the duplication between validation logic and type definitions. It integrates naturally with Express middleware (validate request body, return 400 with structured errors). Zod schemas can be shared with the frontend for client-side pre-validation. The library is lightweight with zero dependencies.

**Alternatives Considered**:
- **Joi**: Mature validation library but does not infer TypeScript types from schemas. Requires maintaining separate type definitions.
- **Yup**: Similar to Joi with better TypeScript support but less ergonomic API than Zod for complex schemas.
- **Manual validation**: Rejected because hand-written validation is error-prone and produces inconsistent error messages across endpoints.
- **class-validator (decorators)**: Requires class-based DTOs which conflict with the functional service pattern used in this project.

---

### Rate Limiting (Phase 1)

**Decision**: `express-rate-limit` with in-memory store is applied to authentication endpoints (login, shift open/close) from Phase 1. Limits: 10 failed login attempts per 15 minutes per IP. Redis-backed rate limiting across all endpoints is deferred to Phase 2.

**Rationale**: Brute-force protection on login endpoints is a baseline security requirement that should not wait for Redis infrastructure. In-memory rate limiting is zero-config, has no additional dependencies beyond the middleware, and is effective for single-process deployments. The SPEC.md deferred all rate limiting to Phase 2 (Redis), but basic auth protection is too critical to defer.

**Alternatives Considered**:
- **No rate limiting until Phase 2 (Redis)**: Originally specified in SPEC.md. Rejected because login endpoints without rate limiting are vulnerable to credential stuffing attacks from day one.
- **Redis-backed rate limiting in Phase 1**: Rejected because adding Redis as a Phase 1 dependency increases infrastructure complexity. In-memory is sufficient for single-process deployment.

---

## Data Layer

### PostgreSQL 16

**Decision**: PostgreSQL 16 is the primary database.

**Rationale**: PostgreSQL is the strongest open-source relational database for this workload. Key advantages over MySQL for this project: native JSONB for flexible storage of tax configurations and audit log details, better support for row-level security (planned for Phase 2 multi-tenant isolation), superior handling of concurrent writes (relevant for multi-terminal inventory updates), `FOR UPDATE SKIP LOCKED` for queue-like patterns, and a mature ecosystem of extensions. The financial year-aware invoice numbering and concurrent inventory decrement scenarios benefit from PostgreSQL's transaction isolation guarantees.

**Alternatives Considered**:
- **MySQL 8**: Evaluated as a widely deployed alternative. Rejected because PostgreSQL's JSONB, RLS, and advanced concurrency features are directly relevant to Phase 2 requirements. Switching databases later is expensive.
- **SQLite**: Considered for development simplicity. Rejected because multi-terminal concurrent writes to SQLite under WAL mode are unsuitable for production POS workloads.

---

### Kysely as Query Builder

**Decision**: Kysely is used for all runtime database queries in the backend.

**Rationale**: Kysely provides fully type-safe SQL query building that maps TypeScript types to table schemas. Unlike ORMs, it does not hide SQL semantics — queries look like SQL and are easy to read, debug, and optimize. The type safety catches column name typos and incorrect join conditions at compile time. It is lightweight with no runtime overhead from ORM features (lazy loading, change detection, entity proxies).

**Alternatives Considered**:
- **Prisma**: Evaluated as the most popular TypeScript ORM. Rejected because Prisma's generated client abstracts SQL in ways that make it harder to write efficient queries for complex reporting scenarios (the GST summary and cashier performance reports are non-trivial joins and aggregations). Prisma migrations are also a parallel system that conflicts with the decision to use Knex for migrations. Prisma's binary engine is an additional deployment dependency.
- **TypeORM**: Evaluated as a mature ORM. Rejected because TypeORM's active record and repository patterns add ORM overhead and the query builder API is less ergonomic than Kysely for complex queries.
- **Drizzle ORM**: Considered as a modern lightweight alternative. Compared to Kysely, Drizzle is newer with a smaller ecosystem. Kysely has stronger type inference for complex multi-table joins relevant to the reporting queries in this project.
- **Raw `pg` queries with manual types**: Considered for maximum control. Rejected because manual typing of every query result is a maintenance burden that Kysely eliminates.

---

### Knex for Migrations

**Decision**: Knex.js is used exclusively for database migrations. It is not used for runtime queries (Kysely handles those).

**Rationale**: Knex provides a battle-tested migration runner with a clean migration file format, rollback support, and a lock table to prevent concurrent migration runs. Using raw SQL in migration files (via Knex's `knex.raw()`) ensures migrations are readable, reviewable, and not tied to any ORM's schema representation. Separating migrations (Knex) from queries (Kysely) allows each tool to do what it does best.

**Alternatives Considered**:
- **Prisma Migrate**: Rejected because adopting Prisma only for migrations while using Kysely for queries means maintaining two schema representations (Prisma schema + Kysely types). The mismatch is a maintenance burden.
- **Flyway / Liquibase**: Evaluated as mature migration tools from the Java ecosystem. Rejected because they require a JVM dependency, which is operationally undesirable in a Node.js Docker environment.
- **node-pg-migrate**: Considered as a lightweight alternative to Knex for migrations. Rejected because Knex is more widely adopted with better documentation and has an established track record in the Node.js ecosystem.
- **Kysely migrations**: Kysely has a built-in migration system. Evaluated but rejected in favour of Knex because Knex's migration runner is more mature and the separation makes the intent explicit — Knex is the schema management layer, Kysely is the query layer.

---

## Authentication

### JWT over Sessions

**Decision**: Authentication uses JSON Web Tokens (JWT) issued at login, stored in the browser (HTTP-only cookie or localStorage per frontend). Tokens include `tenantId`, `userId`, and `role` claims. `bcryptjs` is used for password hashing.

**Rationale**: JWTs are stateless — the server does not need to maintain session state in a store. This is particularly well-suited for a multi-terminal POS where multiple browser sessions may be active simultaneously across different devices. Stateless tokens simplify horizontal scaling and eliminate the need for a Redis session store in Phase 1. The `tenantId` and `role` claims embedded in the token mean every request carries its authorization context without a database lookup.

**Alternatives Considered**:
- **Server-side sessions (express-session + Redis)**: Evaluated for the ability to invalidate sessions immediately (e.g., when an employee is deactivated). Rejected for Phase 1 because the stateless JWT model is simpler to operate and the session invalidation requirement can be addressed with short token expiry (e.g., 8-hour tokens aligned with shift duration) plus a token blacklist for critical revocations if needed in Phase 2.
- **Passport.js**: Evaluated as an authentication middleware framework. Rejected because it is a strategy abstraction layer, not an authentication implementation. Direct `jsonwebtoken` + `bcryptjs` is simpler and more explicit for the use case.
- **OAuth2 / SSO**: Out of scope for Phase 1. Tenant users authenticate with phone number + password, not via external identity providers.

### JWT Auth Tiers

**Decision**: Two separate JWT signing secrets and issuers — one for the tenant API (port 4000) and one for the admin API (port 5001). Tokens issued by the admin API are not valid on the tenant API and vice versa.

**Rationale**: Prevents a compromised tenant token from being replayed against admin endpoints. Reinforces the dual-API security boundary at the token level.

---

## i18n

### react-i18next

**Decision**: `react-i18next` is the i18n framework for both frontend packages. Translation keys are namespaced by feature module (e.g., `checkout.payButton`, `inventory.searchPlaceholder`). English is the default/fallback locale. Translation files are JSON, one file per namespace per locale.

**Rationale**: The constitution mandates that all user-facing text be served via translation keys from day one, with no hardcoded UI strings. `react-i18next` is the most mature i18n solution in the React ecosystem, built on `i18next` which handles namespace management, fallback chaining, and pluralisation. It integrates via hooks (`useTranslation`) with no render-prop boilerplate. Namespace support allows splitting translations by feature, keeping files manageable as the UI grows. Adding a new language requires only adding a new translation file — no component changes.

**Alternatives Considered**:
- **react-intl (FormatJS)**: Evaluated as a well-maintained alternative with strong ICU message format support. Rejected because `react-i18next`'s namespace system and plugin ecosystem are a better fit for a large feature set that will grow over multiple phases. The `useTranslation` hook API is ergonomic, and with TypeScript strict mode on the frontend, translation key lookups are type-checked at compile time.
- **Lingui**: Considered for its compile-time extraction and smaller runtime. Rejected because the additional build step complexity is not warranted for Phase 1.
- **Hardcoded strings with a later migration**: Explicitly rejected by the constitution. Retrofitting i18n onto an existing codebase is expensive and error-prone. Translation infrastructure is mandatory from the first commit.

---

## Testing

### Playwright for E2E Testing

**Decision**: Playwright is the E2E testing framework, housed in the `e2e/` package. E2E tests exercise the primary user journey for each feature against the running frontend in a real browser. E2E verification is a hard gate: a feature is not marked done until its Playwright tests pass.

**Rationale**: The constitution explicitly mandates E2E testing via Playwright MCP server as a feature-completion gate. Playwright supports Chromium, Firefox, and WebKit; has a reliable auto-wait mechanism that reduces flakiness; and integrates with CI via Docker. The Playwright MCP server allows Claude Code to execute E2E tests interactively during implementation, bridging automated testing and AI-assisted development. All dependencies (PostgreSQL, backend, frontends) can be started via `docker compose up -d` before running E2E tests.

**Alternatives Considered**:
- **Cypress**: Evaluated as the historically dominant E2E framework for web apps. Rejected because the constitution specifically mandates Playwright MCP, and Playwright's multi-browser support and superior handling of concurrent browser contexts are better suited for testing a multi-terminal POS scenario.
- **Selenium / WebDriver**: Rejected for its slower execution, higher flakiness, and significantly more complex API compared to Playwright.
- **Manual QA only**: Rejected by the constitution. E2E automation is a non-negotiable quality gate.

### Unit and Integration Testing

**Decision**: Jest (or Vitest) for unit tests on business logic (tax calculations, invoice numbering, inventory mutations, discount rules). Supertest for HTTP-level integration tests against the Express APIs.

**Rationale**: Unit tests with edge case coverage are constitutionally mandated for critical business logic. Tax calculations and GST compliance have zero-tolerance accuracy requirements (SC-004, SC-007). Integration tests verify that the full request pipeline — middleware, controller, service, database — works correctly for the primary happy path of each user story.

---

## DevOps

### Docker and Docker Compose

**Decision**: Each package (backend, frontend, admin-frontend) has a Dockerfile. Docker Compose orchestrates the full local development stack: backend, both frontends, PostgreSQL 16, Prometheus, and Grafana.

**Rationale**: Docker ensures environment parity between local development, CI, and production. Docker Compose eliminates "works on my machine" issues for database setup and inter-service connectivity. A single `docker compose up` gives a fully functional local environment.

**Alternatives Considered**:
- **Local process execution without Docker**: Rejected because it requires developers to manage PostgreSQL installation, version alignment, and environment variables manually. The complexity grows with the number of services.
- **Kubernetes for local development**: Evaluated via tools like Minikube or k3d. Rejected as over-engineering for a development environment with four services.

---

### GitHub Actions and GHCR

**Decision**: CI/CD is implemented via GitHub Actions. Docker images are published to GitHub Container Registry (GHCR).

**Rationale**: GitHub Actions is tightly integrated with the repository (no separate CI service to configure), has a large marketplace of actions, and provides free minutes for open/private repositories. GHCR is the natural container registry for GitHub-hosted projects — authentication uses existing GitHub tokens.

**Alternatives Considered**:
- **CircleCI / Travis CI**: Rejected in favour of GitHub Actions' tighter repository integration and reduced configuration overhead.
- **Docker Hub**: Considered for registry hosting. Rejected in favour of GHCR because GHCR is free for private images, co-located with the repository, and uses the same authentication credentials.

---

### Nginx as Reverse Proxy

**Decision**: Nginx serves as the reverse proxy in production, routing requests to the appropriate backend port (4000 / 5001) and serving static assets for both frontends.

**Rationale**: Nginx is the standard reverse proxy for Node.js applications. It handles TLS termination, request buffering, and static asset serving more efficiently than Node.js itself. The dual-API pattern maps cleanly to two `upstream` blocks in Nginx configuration.

**Alternatives Considered**:
- **Caddy**: Evaluated for its automatic HTTPS management. Viable alternative, but Nginx's maturity and the team's existing familiarity make it the lower-risk choice.
- **HAProxy**: Considered for load balancing. Not needed for Phase 1's single-node deployment.

---

### Prometheus + Grafana for Metrics

**Decision**: `prom-client` is used in the backend to expose a `/metrics` endpoint in Prometheus format. Grafana is provisioned via Docker Compose for dashboards.

**Rationale**: Operational visibility is essential for a production SaaS POS. `prom-client` integrates with Express with minimal overhead. Prometheus + Grafana is the standard open-source metrics stack, and provisioning it in Docker Compose makes it available from day one of development without additional SaaS cost.

**Alternatives Considered**:
- **Datadog / New Relic**: Evaluated as managed APM solutions. Rejected for Phase 1 due to cost and the desire to keep the stack self-hosted.
- **No metrics (Phase 1)**: Rejected. The constitution's performance requirements (p95 latency thresholds, memory stability over 8-hour shifts) require instrumentation to verify compliance.

---

## Phase 1 Scope Boundaries

### Local Disk Storage for File Uploads

**Decision**: Product images are stored on the server's local filesystem via Multer. Sharp generates thumbnails on upload. The file path is stored in the database.

**Rationale**: Local storage is the simplest implementation for Phase 1. Multer + Sharp is a well-established combination in the Node.js ecosystem. Cloud storage (S3 or equivalent) requires additional credentials, SDK configuration, and cost. The spec explicitly notes cloud migration as a future enhancement.

**Alternatives Considered**:
- **AWS S3 / Cloudflare R2 / Google Cloud Storage**: All evaluated. Rejected for Phase 1 in favour of simplicity. The storage service abstraction will be designed so that swapping the local disk provider for a cloud provider in Phase 2 requires only changing the storage service implementation.
- **Database BLOB storage**: Rejected unconditionally. Storing binary files in the database degrades query performance and backup sizes.

---

### Browser-Based Thermal Printing (window.print)

**Decision**: Thermal receipt printing uses `window.print()` with thermal-optimised CSS (80mm paper width media query). No direct ESC/POS integration in Phase 1.

**Rationale**: Browser-based printing requires no driver installation, no native app, and works on any device with a browser. The simplicity enables Phase 1 delivery without hardware integration complexity. The thermal CSS approach is sufficient for standard 80mm receipt printers configured as the system default printer.

**Alternatives Considered**:
- **Direct ESC/POS via WebUSB / node-thermal-printer**: Evaluated for direct printer control without browser print dialogs. Rejected for Phase 1 because it requires driver setup per terminal and significantly more development complexity. Planned for Phase 2.
- **QZ Tray**: Evaluated as a Java-based bridge for direct printer access from browsers. Rejected for Phase 1 due to the additional software dependency on every POS terminal.

---

### Manual UPI/Card Payment Verification

**Decision**: UPI and card payment verification is manual in Phase 1 — the cashier confirms receipt of payment and marks the transaction as paid. No payment gateway integration.

**Rationale**: Automatic payment verification requires integration with payment gateways (Razorpay, PayU, or similar) and webhook infrastructure. This is a significant development effort that is not required to validate the core POS workflow. Manual verification is how most small Indian retail stores operate today. Auto-verification is explicitly scoped to Phase 2 in the spec.

**Alternatives Considered**:
- **Razorpay integration (Phase 1)**: Evaluated for immediate UPI auto-verification. Rejected because payment gateway integration is complex (webhook handling, reconciliation, error handling, sandbox/production environment management) and would delay Phase 1 delivery without being on the critical path for core POS functionality.
- **Stripe**: Not applicable for the Indian market (primary payment methods are UPI and local card networks).
