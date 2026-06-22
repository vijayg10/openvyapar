FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/backend/package.json packages/backend/
RUN pnpm install --frozen-lockfile --filter backend

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/backend/node_modules ./packages/backend/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/backend packages/backend
RUN cd packages/backend && pnpm run build \
    && npx tsc --outDir dist/migrations --rootDir migrations migrations/*.ts --skipLibCheck --esModuleInterop --module commonjs --target ES2022 \
    && npx tsc --outDir dist/seeds --rootDir seeds seeds/*.ts --skipLibCheck --esModuleInterop --module commonjs --target ES2022

FROM node:20-alpine AS runtime
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/backend/node_modules ./packages/backend/node_modules
COPY --from=build /app/packages/backend/dist ./packages/backend/dist
COPY packages/backend/package.json packages/backend/
COPY packages/backend/knexfile.js packages/backend/
COPY packages/backend/migrations packages/backend/migrations/

EXPOSE 4000
WORKDIR /app/packages/backend
CMD ["node", "dist/server.js"]
