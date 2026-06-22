FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/admin-frontend/package.json packages/admin-frontend/
RUN pnpm install --frozen-lockfile --filter admin-frontend

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/admin-frontend/node_modules ./packages/admin-frontend/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/admin-frontend packages/admin-frontend
RUN cd packages/admin-frontend && pnpm run build

FROM nginx:alpine AS runtime
COPY --from=build /app/packages/admin-frontend/dist /usr/share/nginx/html
COPY packages/admin-frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3001
CMD ["nginx", "-g", "daemon off;"]
