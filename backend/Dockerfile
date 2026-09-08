# ============================================================
# NextRoof — Multi-stage Dockerfile
# backend/Dockerfile  (Playwright base provides headless Chromium
# for portal scraping — defeats Cloudflare/WAF bot challenges)
# ============================================================
ARG SERVICE_NAME=api-gateway
ARG APP_NAME=${SERVICE_NAME}
ARG NODE_ENV=production
ARG BUILD_DATE
ARG GIT_SHA
ARG PLAYWRIGHT_TAG=v1.48.0-jammy

# ── Stage 1: Dependencies ─────────────────────────────────────
FROM mcr.microsoft.com/playwright:${PLAYWRIGHT_TAG} AS deps
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm install --omit=dev && npm cache clean --force

# ── Stage 2: Build ────────────────────────────────────────────
FROM mcr.microsoft.com/playwright:${PLAYWRIGHT_TAG} AS builder
ARG APP_NAME
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm install
ARG CACHE_BUST=0
RUN echo "build cachebust ${CACHE_BUST} at $(date +%s)"
# Force rebuild on every deploy
RUN echo "deploy $(date +%s)" > /tmp/.rebuild
COPY . .
RUN npm run build:${APP_NAME}

# ── Stage 3: Production ───────────────────────────────────────
FROM mcr.microsoft.com/playwright:${PLAYWRIGHT_TAG} AS production
ARG SERVICE_NAME=api-gateway
ARG APP_NAME=${SERVICE_NAME}
ARG BUILD_DATE
ARG GIT_SHA
ENV NODE_ENV=production
# Bake the app name into the image at build time so the CMD resolves correctly
ENV SERVICE_NAME=${APP_NAME}
# Playwright browsers are installed system-wide in the base image
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Avoid interactive prompts (e.g. tzdata) during apt installs
ENV DEBIAN_FRONTEND=noninteractive

# Security hardening
RUN apt-get update && apt-get install -y --no-install-recommends curl tzdata dumb-init && rm -rf /var/lib/apt/lists/*
RUN groupadd --system nextroof && useradd --system --no-create-home --shell /usr/sbin/nologin -g nextroof nextroof
WORKDIR /app

# Copy only what we need
COPY --from=deps --chown=nextroof:nextroof /app/node_modules ./node_modules
COPY --from=builder --chown=nextroof:nextroof /app/dist ./dist
COPY --chown=nextroof:nextroof package*.json ./
# Ops scripts (Price Paid backfill, verification, etc.) run as AKS Jobs
COPY --chown=nextroof:nextroof scripts/ ./scripts/

# The base image ships a Chromium built for its own Playwright version, but the
# installed `playwright` package (pinned to 1.62.1) needs its matching browser
# revision. PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 in earlier stages skipped the
# download, so install it explicitly here (runs as root, before USER nextroof).
RUN PLAYWRIGHT_BROWSERS_PATH=/ms-playwright node node_modules/playwright/cli.js install --with-deps chromium

# Labels for container registry
LABEL org.opencontainers.image.created="${BUILD_DATE}"
LABEL org.opencontainers.image.revision="${GIT_SHA}"
LABEL org.opencontainers.image.vendor="NextRoof Ltd"
LABEL org.opencontainers.image.title="nextroof-${APP_NAME}"
LABEL com.nextroof.service="${APP_NAME}"

USER nextroof
# Only the API gateway exposes a port; the others are TCP listeners.
EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
# Run with sh -c to expand APP_NAME
CMD ["sh", "-c", "MAIN=$(find /app/dist/apps/${SERVICE_NAME} -name main.js | head -1) && node $MAIN"]
