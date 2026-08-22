# ============================================================
# NextRoof — Multi-stage Dockerfile
# backend/Dockerfile
# ============================================================
ARG SERVICE_NAME=api-gateway
ARG APP_NAME=${SERVICE_NAME}
ARG NODE_ENV=production
ARG BUILD_DATE
ARG GIT_SHA

# ── Stage 1: Dependencies ─────────────────────────────────────
FROM node:20-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# ── Stage 2: Build ────────────────────────────────────────────
FROM node:20-alpine AS builder
ARG APP_NAME
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build:${APP_NAME}

# ── Stage 3: Production ───────────────────────────────────────
FROM node:20-alpine AS production
ARG SERVICE_NAME=api-gateway
ARG APP_NAME=${SERVICE_NAME}
ARG BUILD_DATE
ARG GIT_SHA
ENV NODE_ENV=production
# Bake the app name into the image at build time so the CMD resolves correctly
ENV SERVICE_NAME=${APP_NAME}

# Security hardening
RUN addgroup -S nextroof && adduser -S nextroof -G nextroof
RUN apk add --no-cache curl tzdata dumb-init
WORKDIR /app

# Copy only what we need
COPY --from=deps --chown=nextroof:nextroof /app/node_modules ./node_modules
COPY --from=builder --chown=nextroof:nextroof /app/dist ./dist
COPY --chown=nextroof:nextroof package*.json ./
# Ops scripts (Price Paid backfill, verification, etc.) run as AKS Jobs
COPY --chown=nextroof:nextroof scripts/ ./scripts/

# Labels for container registry
LABEL org.opencontainers.image.created="${BUILD_DATE}"
LABEL org.opencontainers.image.revision="${GIT_SHA}"
LABEL org.opencontainers.image.vendor="NextRoof Ltd"
LABEL org.opencontainers.image.title="nextroof-${APP_NAME}"
LABEL com.nextroof.service="${APP_NAME}"

USER nextroof
# Only the API gateway exposes a port; the others are TCP listeners.
# We'll expose 3000 broadly but docker-compose controls mapping.
EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
# Run with sh -c to expand APP_NAME
CMD ["sh", "-c", "MAIN=$(find /app/dist/apps/${SERVICE_NAME} -name main.js | head -1) && node $MAIN"]
