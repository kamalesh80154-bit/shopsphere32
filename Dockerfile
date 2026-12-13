# syntax=docker/dockerfile:1.7
# ==============================================================================
# ShopSphere Full-Stack Production Dockerfile (Zero-Config Turnkey Deploy)
# ------------------------------------------------------------------------------
# Stack & Versions (aligned with repo package.json / local toolchain):
#   - Node.js    : 24.21.0-alpine (Express 5.3, Zod 4.6, pg 8.23)
#   - Frontend   : React 19.3 + Vite 8.4 + Tailwind CSS 4.3 + Motion 15.0
#   - Proxy      : Nginx (SPA routing + reverse proxy for /api, /health, /uploads)
#   - Database   : External PostgreSQL via DATABASE_URL, OR automatic embedded
#                  PostgreSQL fallback if no external database is configured.
#
# Build Targets:
#   1. Full-stack (default): docker build -f dockerfile -t shopsphere:latest .
#   2. Backend only        : docker build -f dockerfile --target backend -t shopsphere-api .
#   3. Frontend only       : docker build -f dockerfile --target frontend -t shopsphere-web .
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
    echo "[ERROR] Missing DATABASE_URL or DB_PASSWORD for standalone backend target."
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
# Stage 5 (Default): Unified Full-Stack Deploy Container (Nginx + Node + Fallback DB)
# Serves React SPA on $PORT (default 3000) and proxies /api, /health, /uploads
# to internal Node Express server on 127.0.0.1:3001.
# If DATABASE_URL/DB_PASSWORD is unset, starts embedded PostgreSQL automatically.
# ------------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app

RUN apk add --no-cache nginx curl tini postgresql postgresql-contrib su-exec && \
    mkdir -p /app/backend/backend/uploads /run/nginx /var/log/nginx /run/postgresql /var/lib/postgresql/data && \
    chown -R node:node /app && \
    chown -R postgres:postgres /run/postgresql /var/lib/postgresql/data

ENV NODE_ENV=production \
    PORT=3000 \
    BACKEND_INTERNAL_PORT=3001 \
    PGDATA=/var/lib/postgresql/data \
    APP_NAME="ShopSphere Backend" \
    LOG_LEVEL=info \
    CORS_ALLOW_CREDENTIALS=true \
    CSRF_ENABLED=true \
    DEFAULT_CURRENCY=INR \
    UPLOAD_DRIVER=local \
    UPLOAD_DIR=backend/uploads \
    ENABLE_BACKGROUND_JOBS=true \
    RUN_MIGRATIONS=true \
    RUN_SEED=auto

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

RUN cat <<'EOF' > /app/backend/auto-seed.mjs
import bcrypt from 'bcryptjs';
import { query, closePool } from './backend/src/config/database.js';
import { getConfig } from './backend/src/config/env.js';
import { seedDatabase } from './backend/seeds/seed.js';

try {
  const res = await query('SELECT COUNT(*)::int AS c FROM products');
  if (Number(res.rows[0]?.c || 0) === 0) {
    console.log('Empty database detected; seeding sample catalog and admin account...');
    const cfg = getConfig();
    await seedDatabase({ ...cfg, isProduction: false });
    const hash = await bcrypt.hash('Admin@123', 10);
    await query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_email_verified)
       VALUES ($1, $2, $3, $4, 'admin', TRUE, TRUE)
       ON CONFLICT (LOWER(email)) DO NOTHING`,
      ['kamalesh', 'admin@123', '+919800000099', hash]
    );
    console.log('Auto-seed completed.');
  }
} finally {
  await closePool();
}
EOF

RUN cat <<'EOF' > /app/start.sh && chmod +x /app/start.sh
#!/bin/sh
set -e

PUBLIC_PORT="${PORT:-3000}"
API_PORT="${BACKEND_INTERNAL_PORT:-3001}"
EMBEDDED_PG=false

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

if [ -z "${COOKIE_SECURE}" ]; then
    case "${FRONTEND_URL}" in
        https://*) export COOKIE_SECURE=true ;;
        *) export COOKIE_SECURE=false ;;
    esac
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
    EMBEDDED_PG=true
    echo "[WARN] No external DATABASE_URL/DB_PASSWORD provided; starting embedded PostgreSQL."
    chown -R postgres:postgres /run/postgresql "${PGDATA}"
    if [ ! -f "${PGDATA}/PG_VERSION" ]; then
        su-exec postgres initdb -D "${PGDATA}" --username=postgres --auth-local=trust --auth-host=md5 >/dev/null
        echo "listen_addresses='127.0.0.1'" >> "${PGDATA}/postgresql.conf"
    fi
    su-exec postgres pg_ctl -D "${PGDATA}" -l /var/log/postgresql.log -w start
    su-exec postgres psql -U postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='postgres'" >/dev/null
    su-exec postgres psql -U postgres -c "ALTER USER postgres WITH PASSWORD 'shopsphere_local';" >/dev/null
    su-exec postgres psql -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='shopsphere_dev'" | grep -q 1 || \
        su-exec postgres createdb -U postgres shopsphere_dev
    export DB_HOST=127.0.0.1
    export DB_PORT=5432
    export DB_NAME=shopsphere_dev
    export DB_USER=postgres
    export DB_PASSWORD=shopsphere_local
    export DB_SSL=false
fi

if [ "${RUN_MIGRATIONS}" = "true" ]; then
    echo "Running PostgreSQL migrations..."
    node backend/migrations/migrate.js
fi

if [ "${RUN_SEED}" = "auto" ]; then
    node /app/backend/auto-seed.mjs
fi

PORT="${API_PORT}" node backend/server.js &
NODE_PID=$!

nginx -g "daemon off;" &
NGINX_PID=$!

cleanup() {
    kill -TERM "${NODE_PID}" "${NGINX_PID}" 2>/dev/null || true
    wait "${NODE_PID}" 2>/dev/null || true
    wait "${NGINX_PID}" 2>/dev/null || true
    if [ "${EMBEDDED_PG}" = "true" ]; then
        su-exec postgres pg_ctl -D "${PGDATA}" -m fast -w stop >/dev/null 2>&1 || true
    fi
}
trap cleanup INT TERM

while kill -0 "${NODE_PID}" 2>/dev/null && kill -0 "${NGINX_PID}" 2>/dev/null; do
    sleep 2
done

cleanup
exit 1
EOF

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3000}/health" || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/app/start.sh"]
