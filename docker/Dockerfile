# syntax=docker/dockerfile:1
# =============================================================================
# Al Toque — imagen de la aplicación (Next.js: frontend + backend en un proceso)
# Multi-stage: deps → build → migrator (CLI de Prisma) → runtime (no root).
# Contexto de build: raíz del repositorio (ver docker/docker-compose.yaml).
# =============================================================================
ARG NODE_IMAGE=node:24-alpine

# --- 1. Dependencias -----------------------------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
# allowScripts en package.json autoriza solo los postinstall necesarios
# (motores de Prisma y esbuild).
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# --- 2. Build ------------------------------------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Genera el cliente Prisma, compila Next.js (salida standalone) y empaqueta
# los scripts de seed y retención. prisma.config.ts exige DATABASE_URL al
# cargarse; en el build no hay conexión, así que basta un valor ficticio que no
# queda en la imagen final.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build

# --- 3. CLI de Prisma para migraciones en el arranque --------------------------
FROM ${NODE_IMAGE} AS migrator
WORKDIR /opt/migrator
RUN apk add --no-cache openssl
RUN printf '%s\n' \
  '{' \
  '  "name": "al-toque-migrator",' \
  '  "private": true,' \
  '  "dependencies": { "prisma": "7.10.1", "dotenv": "18.0.10" },' \
  '  "allowScripts": { "@prisma/engines@7.10.1": true, "prisma@7.10.1": true }' \
  '}' > package.json
RUN --mount=type=cache,target=/root/.npm npm install --omit=dev --no-audit --no-fund

# --- 4. Runtime ----------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl tini

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    UPLOAD_DIR=/app/uploads

# Servidor Next.js standalone (incluye solo los node_modules que usa).
COPY --from=build --chown=node:node /app/frontend/.next/standalone ./
COPY --from=build --chown=node:node /app/frontend/.next/static ./frontend/.next/static
COPY --from=build --chown=node:node /app/frontend/public ./frontend/public

# Migraciones versionadas + configuración y CLI de Prisma.
COPY --from=build --chown=node:node /app/backend/prisma ./backend/prisma
COPY --from=build --chown=node:node /app/backend/prisma.config.ts ./backend/prisma.config.ts
COPY --from=migrator --chown=node:node /opt/migrator/node_modules ./backend/node_modules

# Scripts de operación (seed y retención) ya empaquetados.
COPY --from=build --chown=node:node /app/backend/dist ./backend/dist
COPY --chown=node:node scripts/wait-for-db.sh scripts/healthcheck.sh docker/entrypoint.sh ./scripts/

RUN chmod +x ./scripts/*.sh \
  && mkdir -p /app/uploads \
  && chown -R node:node /app/uploads

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=5 CMD ["/app/scripts/healthcheck.sh"]

ENTRYPOINT ["/sbin/tini", "--", "/app/scripts/entrypoint.sh"]
CMD ["node", "frontend/server.js"]
