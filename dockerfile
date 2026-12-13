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
#   DATABASE_URL (or DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD)
# Recommended Persistent Runtime Env Vars:
#   FRONTEND_URL, JWT_ACCESS_SECRET (32+ chars), JWT_REFRESH_SECRET (32+ chars)
# Optional Razorpay Test Mode Env Vars (COD works without them):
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
    ENABLE_BACKGROUND_JOBS=true \
    RUN_MIGRATIONS=true

COPY --chown=node:node --from=backend-deps /app/backend/node_modules ./node_modules
COPY --chown=node:node backend/ ./

RUN cat <<'EOF' > /app/backend/backend-start.sh && chmod +x /app/backend/backend-start.sh && chown node:node /app/backend/backend-start.sh
#!/bin/sh
set -e

if [ -z "${FRONTEND_URL}" ] && [ -z "${client_url}" ]; then
    if [ -n "${RENDER_EXTERNAL_URL}" ]; then
        export FRONTEND_URL="${RENDER_EXTERNAL_URL}"
    elif [ -n "${RAILWAY_PUBLIC_DOMAIN}" ]; then
        export FRONTEND_URL="https://${RAILWAY_PUBLIC_DOMAIN}"
    elif [ -n "${KOYEB_PUBLIC_DOMAIN}" ]; then
        export FRONTEND_URL="https://${KOYEB_PUBLIC_DOMAIN}"
    else
        export FRONTEND_URL="http://localhost:${PORT:-3000}"
    fi
fi

if [ -z "${APP_URL}" ]; then
    export APP_URL="${FRONTEND_URL}"
fi

SECRETS_FILE="/tmp/.shopsphere_jwt_env"
if [ -z "${JWT_ACCESS_SECRET}" ] || [ -z "${JWT_REFRESH_SECRET}" ]; then
    if [ ! -f "${SECRETS_FILE}" ]; then
        node -e "const c=require('crypto'); console.log('GEN_ACCESS='+c.randomBytes(32).toString('hex')); console.log('GEN_REFRESH='+c.randomBytes(32).toString('hex'));" > "${SECRETS_FILE}"
        chmod 600 "${SECRETS_FILE}"
    fi
    . "${SECRETS_FILE}"
    if [ -z "${JWT_ACCESS_SECRET}" ]; then
        export JWT_ACCESS_SECRET="${GEN_ACCESS}"
        echo "[WARN] JWT_ACCESS_SECRET not set; using ephemeral container secret."
    fi
    if [ -z "${JWT_REFRESH_SECRET}" ]; then
        export JWT_REFRESH_SECRET="${GEN_REFRESH}"
        echo "[WARN] JWT_REFRESH_SECRET not set; using ephemeral container secret."
    fi
fi

if [ -z "${DATABASE_URL}" ] && [ -z "${DB_PASSWORD}" ]; then
    echo "[ERROR] Missing DATABASE_URL or DB_PASSWORD. Attach a PostgreSQL database and set DATABASE_URL in environment variables."
    exit 1
fi

if [ "${RUN_MIGRATIONS}" = "true" ]; then
    echo "Running PostgreSQL migrations..."
    node backend/migrations/migrate.js
fi

exec node backend/server.js
EOF

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/app/backend/backend-start.sh"]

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
    RUN_MIGRATIONS=true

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

if [ -z "${FRONTEND_URL}" ] && [ -z "${client_url}" ]; then
    if [ -n "${RENDER_EXTERNAL_URL}" ]; then
        export FRONTEND_URL="${RENDER_EXTERNAL_URL}"
    elif [ -n "${RAILWAY_PUBLIC_DOMAIN}" ]; then
        export FRONTEND_URL="https://${RAILWAY_PUBLIC_DOMAIN}"
    elif [ -n "${KOYEB_PUBLIC_DOMAIN}" ]; then
        export FRONTEND_URL="https://${KOYEB_PUBLIC_DOMAIN}"
    else
        export FRONTEND_URL="http://localhost:${PUBLIC_PORT}"
    fi
fi

if [ -z "${APP_URL}" ]; then
    export APP_URL="${FRONTEND_URL}"
fi

SECRETS_FILE="/tmp/.shopsphere_jwt_env"
if [ -z "${JWT_ACCESS_SECRET}" ] || [ -z "${JWT_REFRESH_SECRET}" ]; then
    if [ ! -f "${SECRETS_FILE}" ]; then
        node -e "const c=require('crypto'); console.log('GEN_ACCESS='+c.randomBytes(32).toString('hex')); console.log('GEN_REFRESH='+c.randomBytes(32).toString('hex'));" > "${SECRETS_FILE}"
        chmod 600 "${SECRETS_FILE}"
    fi
    . "${SECRETS_FILE}"
    if [ -z "${JWT_ACCESS_SECRET}" ]; then
        export JWT_ACCESS_SECRET="${GEN_ACCESS}"
        echo "[WARN] JWT_ACCESS_SECRET not set; using ephemeral container secret."
    fi
    if [ -z "${JWT_REFRESH_SECRET}" ]; then
        export JWT_REFRESH_SECRET="${GEN_REFRESH}"
        echo "[WARN] JWT_REFRESH_SECRET not set; using ephemeral container secret."
    fi
fi

if [ -z "${DATABASE_URL}" ] && [ -z "${DB_PASSWORD}" ]; then
    echo "[ERROR] Missing DATABASE_URL or DB_PASSWORD. Attach a PostgreSQL database and set DATABASE_URL in environment variables."
    exit 1
fi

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
