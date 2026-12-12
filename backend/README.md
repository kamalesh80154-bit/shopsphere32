# ShopSphere E-Commerce Backend

A modular, production-minded Node.js + Express 5 + PostgreSQL backend for an e-commerce platform, designed for clean integration with a React/Vite frontend (`http://localhost:5173`) and INR (`paise` minor-unit) monetary arithmetic.

---

## 1. Backend Architecture

```
backend/
├── docs/
│   ├── openapi.js              # OpenAPI 3.0.3 specification served at /api/openapi.json & /api/docs
│   └── frontend-api-client.js  # Drop-in ES module API client for Vite/React frontend
├── migrations/
│   ├── 001_initial_schema.sql  # Complete 23-table relational schema + constraints + indexes + triggers
│   └── migrate.js              # Idempotent SQL migration runner (--init-db, --status)
├── seeds/
│   └── seed.js                 # Non-production development seed (categories, products, variants, coupons, dev users)
├── src/
│   ├── config/
│   │   ├── database.js         # PostgreSQL pg.Pool, query helper, transaction wrapper, startup check
│   │   └── env.js              # Zod-validated environment configuration (supports FRONTEND_URL or client_url)
│   ├── controllers/            # Thin HTTP request/response handlers
│   ├── jobs/
│   │   └── reservationCleanupJob.js  # Releases expired checkout stock reservations & flags abandoned carts
│   ├── middleware/
│   │   ├── auth.js             # JWT + HTTP-only cookie auth, RBAC authorize(), CSRF double-submit check
│   │   ├── errorHandler.js     # Centralized AppError/Zod/PostgreSQL/JWT/Multer error handler + 404 handler
│   │   ├── rateLimiter.js      # Global & auth brute-force rate limiters
│   │   ├── requestId.js        # Request correlation ID header
│   │   ├── upload.js           # Multer memory upload + extension/MIME/magic-byte validation
│   │   └── validate.js         # Express 5-safe Zod validation middleware
│   ├── repositories/           # Parameterized SQL queries & row mappers
│   ├── routes/                 # Versioned REST routers under /api/v1
│   ├── services/               # Business logic, pricing arithmetic, transactions, Razorpay, email, storage, audit
│   ├── utils/                  # AppError, apiResponse, cache, crypto, logger (redacts secrets), money
│   ├── validators/             # Zod schemas for request body, query, params
│   ├── app.js                  # Express app assembly (security headers, CORS, raw webhook body, routes)
│   └── server.js               # Startup DB check, background jobs, graceful shutdown
├── tests/                      # Vitest + Supertest integration & unit test suites
├── uploads/                    # Local image upload target (git-ignored)
└── server.js                   # Entrypoint imported by package.json `start` / `dev`
```

---

## 2. Required Software

- **Node.js**: v20+ (verified on v24.21.0)
- **npm**: v10+ (verified on v11.19.0)
- **PostgreSQL**: v15+ (local service or Docker/managed instance, e.g., managed via pgAdmin)

---

## 3. Installation Commands

```bash
npm install
```

---

## 4. Environment Setup

Copy `.env.example` to `backend/.env` (preserving any existing `PORT` or `client_url` values) and configure your secrets and PostgreSQL credentials:

```env
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=shopsphere_dev
DB_TEST_NAME=shopsphere_test
DB_USER=postgres
DB_PASSWORD=your_postgres_password

JWT_ACCESS_SECRET=replace_with_at_least_32_char_random_access_secret
JWT_REFRESH_SECRET=replace_with_at_least_32_char_random_refresh_secret
```

Startup strictly validates environment variables using Zod (`backend/src/config/env.js`) and exits with a clear field-by-field message if required settings are missing or insecure in production.

---

## 5. Database Creation

You can create `shopsphere_dev` and `shopsphere_test` via **pgAdmin** (Create → Database) or automatically using the migration script:

```bash
npm run db:init
```

---

## 6. Database Migrations

Apply all pending SQL migrations transactionally:

```bash
npm run migrate
```

Check migration status:

```bash
npm run migrate:status
```

---

## 7. Seed Data

Populate realistic INR products, variants, inventory, categories, coupons (`WELCOME10`, `FLAT250`, `FESTIVE20`), and development accounts:

```bash
npm run seed
```

> **Note:** `npm run seed` refuses to run when `NODE_ENV=production`. Development seed credentials default to `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_EMAIL` / `SEED_CUSTOMER_PASSWORD` from `.env` (or dev placeholders documented in `.env.example`).

---

## 8. Development Server Startup

```bash
npm run dev
```

Verify health & interactive Swagger docs:
- Health check: `GET http://localhost:3000/health`
- Swagger UI: `http://localhost:3000/api/docs`
- OpenAPI JSON: `http://localhost:3000/api/openapi.json`

---

## 9. Production Server Startup

```bash
NODE_ENV=production npm start
```

Ensure `NODE_ENV=production`, strong >=32-character `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`, production `DATABASE_URL` (with `DB_SSL=true` if managed), `FRONTEND_URL`, and Razorpay live keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) are set.

---

## 10. API Endpoint Reference (`/api/v1`)

Interactive docs are available at `/api/docs`. All responses follow a consistent envelope:

**Success**
```json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": [],
  "pagination": { "page": 1, "limit": 12, "total": 10, "totalPages": 1 }
}
```

**Error**
```json
{
  "success": false,
  "message": "Product not found",
  "code": "PRODUCT_NOT_FOUND"
}
```

### Core Endpoints

| Area | Endpoints |
|---|---|
| **Health** | `GET /health`, `GET /api/v1/health` |
| **Auth** | `GET /api/v1/auth/csrf-token`, `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `PATCH /me`, `POST /change-password`, `POST /forgot-password`, `POST /reset-password`, `POST /verify-email`, `POST /resend-verification`, `POST /deactivate` |
| **Customer & Addresses** | `GET/PATCH /api/v1/users/me` (alias `/customers/me`), `GET/POST /me/addresses`, `PUT/PATCH/DELETE /me/addresses/:addressId`, `PATCH /me/addresses/:addressId/default`, `GET /me/notifications`, `PATCH /me/notifications/:id/read`, `PATCH /me/notifications/read-all`, `PATCH /me/notification-preferences` |
| **Wishlist** | `GET /api/v1/wishlist`, `POST /api/v1/wishlist`, `DELETE /api/v1/wishlist/:productId` |
| **Categories** | `GET /api/v1/categories`, `GET /api/v1/categories/:idOrSlug`, `POST /api/v1/categories`, `PUT/PATCH /api/v1/categories/:id`, `DELETE /api/v1/categories/:id` |
| **Products** | `GET /api/v1/products`, `GET /products/featured`, `GET /products/:idOrSlug`, `GET /products/:idOrSlug/related`, `POST /products`, `PUT/PATCH /products/:id`, `DELETE /products/:id`, `POST /products/:id/images`, `DELETE /products/:id/images/:imageId`, `POST/PATCH/DELETE /products/:id/variants` |
| **Reviews** | `GET /api/v1/products/:idOrSlug/reviews`, `POST /api/v1/products/:id/reviews`, `PATCH /api/v1/reviews/:reviewId`, `DELETE /api/v1/reviews/:reviewId` |
| **Cart** | `GET /api/v1/cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:itemId`, `DELETE /cart`, `POST /cart/apply-coupon`, `DELETE /cart/coupon`, `POST /cart/merge` |
| **Coupons & Shipping** | `POST /api/v1/coupons/validate`, `POST /api/v1/shipping/calculate` |
| **Checkout & Orders** | `POST /api/v1/checkout`, `GET /api/v1/orders`, `GET /orders/:id`, `GET /orders/:id/tracking`, `GET /orders/:id/invoice`, `POST /orders/:id/cancel` |
| **Payments** | `POST /api/v1/payments/create-order`, `POST /payments/verify`, `POST /payments/fail`, `POST /payments/webhook` |
| **Admin** | `GET /api/v1/admin/dashboard`, `GET /admin/products`, `GET /admin/categories`, `GET /admin/inventory`, `GET /admin/inventory/low-stock`, `PATCH /admin/inventory/:inventoryId`, `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status`, `PATCH /admin/orders/:id/shipment`, `GET /admin/customers`, `GET /admin/customers/:id`, `PATCH /admin/customers/:id`, `GET/POST/PATCH/DELETE /admin/coupons`, `GET /admin/reviews`, `PATCH /admin/reviews/:id/status`, `GET /admin/payments`, `GET /admin/refunds`, `POST /admin/payments/:paymentId/refund`, `GET /admin/reports/sales`, `GET /admin/reports/revenue`, `GET /admin/audit-logs` |

### Example Checkout Request & Response

```json
POST /api/v1/checkout
Idempotency-Key: chk_9c8b4e11d3a4
{
  "addressId": "uuid-of-saved-address",
  "paymentMethod": "razorpay",
  "shippingMethod": "standard",
  "couponCode": "WELCOME10"
}
```

---

## 11. Authentication Flow

1. `POST /api/v1/auth/register` or `/login` issues a short-lived JWT `accessToken` (`15m`) and an opaque `refreshToken` (`7d`, SHA-256 hashed in `refresh_tokens`), returning them in JSON **and** setting HTTP-only cookies (`access_token`, `refresh_token`) plus a readable `csrf_token` cookie.
2. SPAs can authenticate via HTTP-only cookies (sending `X-CSRF-Token` on `POST`/`PUT`/`PATCH`/`DELETE`) **or** via `Authorization: Bearer <accessToken>`.
3. `POST /api/v1/auth/refresh` performs **refresh token rotation** and revokes the entire token family if reuse of a revoked token is detected.
4. Repeated failed logins lock the account temporarily (`MAX_LOGIN_ATTEMPTS`, `LOCK_DURATION_MINUTES`).

---

## 12. Payment Integration Setup (Razorpay)

1. Create a Razorpay account and generate `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (Test Mode or Live).
2. Configure a webhook in Razorpay pointing to `https://your-domain/api/v1/payments/webhook` for `payment.captured` and `payment.failed`, and set `RAZORPAY_WEBHOOK_SECRET`.
3. Never expose `RAZORPAY_KEY_SECRET` to the frontend. In non-production when credentials are blank, the backend runs in documented `test_stub` mode (creating `order_test_*` sessions that still require real HMAC verification and are never falsely auto-paid).

---

## 13. Email Integration Setup

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` for real SMTP delivery via Nodemailer. When `SMTP_HOST` is blank in development/test, emails use a safe JSON preview transport (`devOutbox`).

---

## 14. Testing Commands

Tests run against an isolated PostgreSQL test database (`DB_TEST_NAME`, e.g., `shopsphere_test`) using Vitest and Supertest:

```bash
npm test
```

---

## 15. Frontend Integration

A drop-in ES module client is provided at [`backend/docs/frontend-api-client.js`](backend/docs/frontend-api-client.js). Configure your Vite frontend (`http://localhost:5173`) with:

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

CORS is configured via `FRONTEND_URL` (or `client_url` in `backend/.env`) with `credentials: true`.

---

## 16. Deployment Checklist

- Run `npm run migrate` against your production PostgreSQL instance before booting new application code.
- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none` (if frontend and backend are on different domains over HTTPS), and strong random JWT secrets.
- Put the server behind TLS/HTTPS (reverse proxy such as Nginx, Render, Railway, or AWS ALB with `trust proxy` enabled).
- Configure log aggregation and periodic backups of PostgreSQL and `uploads/` (or switch `UPLOAD_DRIVER=s3`).
