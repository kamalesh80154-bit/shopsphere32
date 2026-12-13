# syntax=docker/dockerfile:1.7
# ==============================================================================
# ShopSphere Full-Stack Production Dockerfile
# ------------------------------------------------------------------------------
# Stack & Versions (aligned with repo package.json / local toolchain):
#   - Node.js : 24.21.0-alpine (backend Express 5.3, Zod 4.6, pg 8.23)
#   - Frontend: React 19.3 + Vite 8.4 + Tailwind CSS 4.3 + Motion 15.0
#   - Proxy   : Nginx (SPA routing + reverse proxy for /api, /health, /uploads)
#
# Build Targets:
#   1. Full-stack (default): docker build -f dockerfile -t shopsphere:latest .
#   2. Backend only        : docker build -f dockerfile --target backend -t shopsphere-api .
#   3. Frontend only       : docker build -f dockerfile --target frontend -t shopsphere-web .
#
# Required Runtime Env Vars when NODE_ENV=production:
#   FRONTEND_URL, DATABASE_URL (or DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD),
#   JWT_ACCESS_SECRET (32+ chars), JWT_REFRESH_SECRET (32+ chars),
#   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
# ==============================================================================

ARG NODE_VERSION=24.21.0-alpine
ARG NGINX_VERSION=1.27-alpine

# ------------------------------------------------------------------------------
# Stage 1: Install & Build Frontend (React 19 + Vite 8)
# ------------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS frontend-builder
WORKDIR /app/frontend

ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY frontend/ ./
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Standalone Frontend Target (Nginx Static + SPA Fallback)
# ------------------------------------------------------------------------------
FROM nginx:${NGINX_VERSION} AS frontend

RUN rm -f /etc/nginx/conf.d/default.conf && \
    cat <<'EOF' > /etc/nginx/conf.d/default.conf
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /images/ {
        expires 30d;
        add_header Cache-Control "public";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
EOF

COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# ------------------------------------------------------------------------------
# Stage 3: Install Backend Production Dependencies
# ------------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS backend-deps
WORKDIR /app/backend

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ------------------------------------------------------------------------------
# Stage 4: Standalone Backend Target (Express API on PORT=3000)
# ------------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS backend
WORKDIR /app/backend

RUN apk add --no-cache curl tini && \
    mkdir -p /app/backend/backend/uploads && \
    chown -R node:node /app/backend

ENV NODE_ENV=production \
    PORT=3000 \
    APP_NAME="ShopSphere Backend" \
    LOG_LEVEL=info \
    CORS_ALLOW_CREDENTIALS=true \
    CSRF_ENABLED=true \
    DEFAULT_CURRENCY=INR \
    UPLOAD_DRIVER=local \
    UPLOAD_DIR=backend/uploads \
    ENABLE_BACKGROUND_JOBS=true

COPY --chown=node:node --from=backend-deps /app/backend/node_modules ./node_modules
COPY --chown=node:node backend/ ./

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "backend/server.js"]

# ------------------------------------------------------------------------------
# Stage 5 (Default): Unified Full-Stack Deploy Container (Nginx + Node API)
# Serves React SPA on $PORT (default 3000) and proxies /api, /health, /uploads
# to internal Node Express server on 127.0.0.1:3001.
# ------------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app

RUN apk add --no-cache nginx curl tini && \
    mkdir -p /app/backend/backend/uploads /run/nginx /var/log/nginx && \
    chown -R node:node /app

ENV NODE_ENV=production \
    PORT=3000 \
    BACKEND_INTERNAL_PORT=3001 \
    APP_NAME="ShopSphere Backend" \
    LOG_LEVEL=info \
    CORS_ALLOW_CREDENTIALS=true \
    CSRF_ENABLED=true \
    DEFAULT_CURRENCY=INR \
    UPLOAD_DRIVER=local \
    UPLOAD_DIR=backend/uploads \
    ENABLE_BACKGROUND_JOBS=true \
    RUN_MIGRATIONS=false

COPY --chown=node:node --from=backend-deps /app/backend/node_modules /app/backend/node_modules
COPY --chown=node:node backend/ /app/backend/
COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html

RUN cat <<'EOF' > /etc/nginx/http.d/default.conf.template
server {
    listen __PUBLIC_PORT__;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    client_max_body_size 10m;

    gzip on;
    gzip_vary on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;

    location ~ ^/(api|health|uploads)(/|$) {
        proxy_pass http://127.0.0.1:__API_PORT__;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /images/ {
        expires 30d;
        add_header Cache-Control "public";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
EOF

RUN cat <<'EOF' > /app/start.sh && chmod +x /app/start.sh
#!/bin/sh
set -e

PUBLIC_PORT="${PORT:-3000}"
API_PORT="${BACKEND_INTERNAL_PORT:-3001}"

sed \
  -e "s/__PUBLIC_PORT__/${PUBLIC_PORT}/g" \
  -e "s/__API_PORT__/${API_PORT}/g" \
  /etc/nginx/http.d/default.conf.template > /etc/nginx/http.d/default.conf

cd /app/backend

if [ "${RUN_MIGRATIONS}" = "true" ]; then
    echo "Running PostgreSQL migrations..."
    node backend/migrations/migrate.js
fi

PORT="${API_PORT}" node backend/server.js &
NODE_PID=$!

nginx -g "daemon off;" &
NGINX_PID=$!

trap 'kill -TERM "${NODE_PID}" "${NGINX_PID}" 2>/dev/null || true' INT TERM

while kill -0 "${NODE_PID}" 2>/dev/null && kill -0 "${NGINX_PID}" 2>/dev/null; do
    sleep 2
done

kill -TERM "${NODE_PID}" "${NGINX_PID}" 2>/dev/null || true
wait "${NODE_PID}" 2>/dev/null || true
wait "${NGINX_PID}" 2>/dev/null || true
exit 1
EOF

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3000}/health" || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/app/start.sh"]
