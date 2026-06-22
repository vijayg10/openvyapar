# Developer Quickstart — Phase 1 MVP (Core POS)

This guide gets the full Phase 1 stack running locally: backend APIs, tenant POS frontend, and admin panel.

---

## Prerequisites

- Node.js >= 20
- pnpm >= 9 (`pnpm install -g pnpm`)
- Docker & Docker Compose (for PostgreSQL)
- Git

---

## Initial Setup

```bash
# Clone and install all workspace dependencies
git clone <repo-url>
cd openvyapar
pnpm install

# Start PostgreSQL 16 in the background
docker compose up postgres -d

# Copy environment config
cp packages/backend/.env.example packages/backend/.env

# Run all database migrations
pnpm run migrate --filter backend

# Seed initial data (admin user, sample tenant, tax configs, sample cashier)
pnpm run seed --filter backend
```

---

## Running the Application

Open three terminal tabs/windows:

```bash
# Terminal 1 — Backend
# Serves tenant API on :4000 and admin API on :5001
pnpm run dev --filter backend

# Terminal 2 — Tenant POS Frontend
# Serves React + Vite dev server on :5173
pnpm run dev --filter frontend

# Terminal 3 — Admin Panel Frontend
# Serves React + Vite dev server on :3001
pnpm run dev --filter admin-frontend
```

---

## Default Credentials

| Role            | Login                       | Password     |
| --------------- | --------------------------- | ------------ |
| Platform Admin  | admin@openvyapar.com         | admin123     |
| Tenant Owner    | 9876543210 (phone)          | owner123     |
| Cashier         | 9876543211 (phone)          | cashier123   |

Tenant users log in with phone number + password. Platform admins log in with email + password.

---

## Key URLs

| Service          | URL                                    |
| ---------------- | -------------------------------------- |
| POS Frontend     | http://localhost:5173                  |
| Admin Panel      | http://localhost:3001                  |
| Tenant API       | http://localhost:4000/api              |
| Admin API        | http://localhost:5001/api/admin        |
| Swagger Docs     | http://localhost:4000/api-docs         |
| Health Check     | http://localhost:4000/api/health       |
| Prometheus Metrics | http://localhost:4000/api/metrics    |

---

## Running Tests

```bash
# Backend unit tests
pnpm test --filter backend

# E2E tests (requires all three app processes running)
pnpm run test:e2e

# Run a specific Playwright E2E suite
npx playwright test --project=e2e
```

### E2E Testing with Playwright MCP

E2E tests are executed via the Playwright MCP server against the running
frontend. This is a **hard gate** per the constitution — no feature is
considered done until its E2E tests pass.

**Starting dependencies for E2E:**

```bash
# 1. Start infrastructure (PostgreSQL) via Docker
docker compose up postgres -d

# 2. Run migrations and seed test data
pnpm run migrate --filter backend
pnpm run seed --filter backend

# 3. Start backend + frontends
pnpm run dev --filter backend
pnpm run dev --filter frontend
pnpm run dev --filter admin-frontend
```

Alternatively, start all dependencies with a single Docker Compose command:

```bash
# Start everything (postgres + backend + frontends) via Docker
docker compose up -d
```

Once services are running, Playwright MCP tests can be triggered to
verify each feature's primary user journey in a real browser.

---

## Environment Variables

All backend config lives in `packages/backend/.env`. Key variables:

| Variable              | Description                                              | Default                                          |
| --------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| `DATABASE_URL`        | PostgreSQL connection string                             | `postgresql://user:password@localhost:5432/pos_db` |
| `DB_SSL`              | Enable SSL for DB connection                             | `false`                                          |
| `JWT_SECRET`          | Secret for signing tenant JWTs (min 64 chars)           | _(required — set a random string)_               |
| `JWT_EXPIRES_IN`      | Tenant JWT expiry                                        | `24h`                                            |
| `ADMIN_JWT_EXPIRES_IN`| Admin JWT expiry                                         | `8h`                                             |
| `PORT`                | Tenant API port                                          | `4000`                                           |
| `ADMIN_PORT`          | Admin API port                                           | `5001`                                           |
| `API_CORS_ORIGIN`     | Allowed origin for tenant API                            | `http://localhost:5173`                          |
| `ADMIN_CORS_ORIGIN`   | Allowed origin for admin API                             | `http://localhost:3001`                          |
| `UPLOAD_DIR`          | Directory for product image uploads                      | `./uploads`                                      |
| `MAX_FILE_SIZE`       | Max upload size in bytes                                 | `10485760` (10 MB)                               |
| `DEFAULT_GST_STATE_CODE` | Default GST state code for intra-state tax split     | `29` (Karnataka)                                 |

Frontend env vars (set in `packages/frontend/.env` and `packages/admin-frontend/.env`):

| Variable           | Description                         | Default                   |
| ------------------ | ----------------------------------- | ------------------------- |
| `VITE_API_URL`     | Tenant API base URL                 | `http://localhost:4000`   |
| `VITE_ADMIN_API_URL` | Admin API base URL                | `http://localhost:5001`   |
| `VITE_BASE_PATH`   | App base path (for sub-path deploys)| `/`                       |

---

## Common Tasks

### Creating a new migration

```bash
# Create a new migration file (uses Knex)
pnpm --filter backend exec knex migrate:make <migration_name> --knexfile knexfile.ts

# Run pending migrations
pnpm run migrate --filter backend
```

Migration files are created in `packages/backend/src/migrations/` and follow the naming convention `NNN_description.ts` (e.g., `015_create_branches.ts`).

### Resetting the database

```bash
# Roll back all migrations and re-run them
pnpm run migrate:rollback --filter backend
pnpm run migrate --filter backend
pnpm run seed --filter backend
```

Or to fully wipe and recreate:

```bash
docker compose down -v          # removes the postgres volume
docker compose up postgres -d
pnpm run migrate --filter backend
pnpm run seed --filter backend
```

### Building for production

```bash
# Build all packages
pnpm run build

# Or build individually
pnpm run build --filter backend
pnpm run build --filter frontend
pnpm run build --filter admin-frontend
```

### Running the full stack with Docker Compose

```bash
# Builds and starts all services (postgres, backend, frontend, admin-frontend)
docker compose up --build

# Run only the infrastructure services (db) and dev servers locally
docker compose up postgres -d
pnpm run dev --filter backend
pnpm run dev --filter frontend
pnpm run dev --filter admin-frontend
```

---

## Project Structure

```
openvyapar/
├── packages/
│   ├── backend/            # Express + TypeScript
│   │   ├── src/
│   │   │   ├── routes/     # API route handlers (tenant + admin)
│   │   │   ├── middleware/ # Auth, RBAC, error handling
│   │   │   ├── db/         # Kysely client + schema types
│   │   │   ├── migrations/ # Knex migration files
│   │   │   ├── seeds/      # Seed data scripts
│   │   │   ├── services/   # Business logic
│   │   │   └── index.ts    # App entry point (starts both API servers)
│   │   ├── knexfile.ts
│   │   ├── .env.example
│   │   └── package.json
│   │
│   ├── frontend/           # Tenant POS — React 18 + Vite 6 + TypeScript/TSX
│   │   ├── src/
│   │   │   ├── pages/      # Route-level page components
│   │   │   ├── components/ # Shared UI components
│   │   │   ├── context/    # Auth, Cart, Theme contexts
│   │   │   └── main.tsx
│   │   ├── .env.example
│   │   └── package.json
│   │
│   └── admin-frontend/     # Platform admin — React 18 + Vite 6
│       ├── src/
│       │   ├── pages/
│       │   ├── components/
│       │   └── main.tsx
│       ├── .env.example
│       └── package.json
│
├── e2e/                    # Playwright E2E tests
│   ├── tests/
│   └── playwright.config.ts
│
├── docker-compose.yml      # PostgreSQL (+ Redis, RabbitMQ stubs for later phases)
├── pnpm-workspace.yaml     # pnpm workspace config
├── package.json            # Root package.json
└── .github/workflows/      # Per-package CI/CD pipelines
```

---

## Troubleshooting

### `pnpm install` fails or packages are missing

Run `pnpm install` from the repo root, not from inside a package. The `pnpm-workspace.yaml` defines the workspaces and links all packages together.

### Cannot connect to PostgreSQL

Verify the container is running and healthy:

```bash
docker compose ps
docker compose logs postgres
```

Check that `DATABASE_URL` in `packages/backend/.env` matches the credentials and port in `docker-compose.yml` (default: `localhost:5432`).

### Migrations fail with "relation does not exist"

The migrations must be run in order. If the database is in a partially migrated state, roll back fully and re-run:

```bash
pnpm run migrate:rollback --filter backend
pnpm run migrate --filter backend
```

### Port already in use

| Port | Service             | Kill command example                |
| ---- | ------------------- | ----------------------------------- |
| 4000 | Tenant API          | `lsof -ti:4000 \| xargs kill`       |
| 5001 | Admin API           | `lsof -ti:5001 \| xargs kill`       |
| 5173 | POS Frontend (Vite) | `lsof -ti:5173 \| xargs kill`       |
| 3001 | Admin Frontend      | `lsof -ti:3001 \| xargs kill`       |

### CORS errors in browser

Ensure `API_CORS_ORIGIN` in `packages/backend/.env` matches the exact origin your frontend is running on (including protocol and port). The default values work for local development without changes.

### Image uploads not working

Create the uploads directory if it does not exist:

```bash
mkdir -p packages/backend/uploads
```

Ensure `UPLOAD_DIR` in `.env` points to a writable path. The default `./uploads` is relative to the backend package root.

### tsx / TypeScript compilation errors

Make sure you are on Node.js 20 or higher:

```bash
node --version   # should be v20.x.x or later
```

The backend uses `tsx` in watch mode for development. If watch mode crashes on startup, check `packages/backend/tsconfig.json` for any misconfigured paths.
