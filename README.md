# ShopSphere

Everything you love. All in one place.

The React storefront uses Vite, React Router, Tailwind, Motion and Sonner. The Node API uses Express, PostgreSQL and Zod. The package root is `backend` and the application lives in `backend/backend`. Run the following PowerShell commands from the project root. Use Node with npm, PostgreSQL 18 and a modern browser. The local verification environment used Node 26.

## Start the existing store

Keep existing local configuration files and the database. On a fresh checkout install packages with `npm.cmd --prefix backend ci` and `npm.cmd --prefix frontend ci`. Use two terminals.

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev
```

Visit http://localhost:5173 and use http://localhost:3000/health to check the service. The API root is http://localhost:3000/api/v1. Use the same hostname for both applications so cookies and CSRF protection work.

## Configuration

Use the keys in `backend/.env.example` as a guide on new machines. The backend reads `backend/backend/.env` and `backend/.env`. Supply private values through secure local configuration. Never commit private configuration. Browser variables are public.

| Area | Settings |
| --- | --- |
| Browser | VITE_API_BASE_URL in frontend/.env.local |
| API | NODE_ENV, PORT, APP_URL, FRONTEND_URL, CORS_ALLOW_CREDENTIALS |
| PostgreSQL | DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_SSL or DATABASE_URL |
| Authentication | JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_DAYS, COOKIE_SECURE, COOKIE_SAME_SITE, COOKIE_DOMAIN, CSRF_ENABLED |
| Commerce | DEFAULT_CURRENCY, DEFAULT_TAX_RATE_BPS, SHIPPING_FLAT_RATE_PAISE, SHIPPING_FREE_THRESHOLD_PAISE, RESERVATION_TTL_MINUTES, ENABLE_BACKGROUND_JOBS |
| Email | SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE, EMAIL_FROM |
| Test payments | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET |

Use separate random signing secrets. Keep credentialed CORS limited to the storefront origin, enable CSRF, and use secure cookies with HTTPS for deployment. Prefer a single origin behind a reverse proxy with `/api/v1` routed to the API. Cookie-based sessions require the browser to read the CSRF cookie.

## Database

For a **new empty development instance only**, configure the database name and role and run `npm.cmd --prefix backend run db:init` if the database needs to be created. Run `npm.cmd --prefix backend run migrate` to apply migrations. Optional sample data is available through `npm.cmd --prefix backend run seed` for a disposable empty database. Skip these initialization steps for an existing installation. Inspect migration state with `npm.cmd --prefix backend run migrate:status`.

## Shopping and payments

Catalog pages are loaded in batches of 50. The storefront filters the complete catalog and displays eight results at a time. This preserves the rating and discount filters on the small development catalog. Move those filters into the API before scaling up. Numeric sample IDs are ignored. Guests can use the cart. Sign in to save wishlist items, manage addresses or check out. Staff and administrators can access /admin.

COD is available without payment credentials. Online checkout accepts only Razorpay test keys. Configure the matching test webhook at `/api/v1/payments/webhook` for payment.captured and payment.failed. Use a trusted HTTPS endpoint and its own webhook secret. Verify the test dashboard, signed webhook, amount and order status before enabling any broader rollout. See [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). The test suite exercises local fixtures only. SMTP delivery requires a real mail configuration with a verified sender. Check links to /reset-password and /verify-email against FRONTEND_URL.

## Verification

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix backend test
Set-Location backend
node backend/tests/browser.mjs
```

The browser script requires the Vite server at localhost:5173, both dependency sets and Microsoft Edge. It starts a temporary API and routes the browser session to it. Run tests only on a local development PostgreSQL server with a role allowed to create test databases. Each run generates a new shopsphere_qa_ database and retains it. The suite verifies isolation before truncating fixture tables. Connection URLs are disabled in tests, so provide separate DB_HOST, DB_PORT, DB_USER and DB_PASSWORD settings. Test databases contain synthetic accounts and orders. Retire them using your database maintenance policy.

## Manual checks

1. Browse the homepage on phone and desktop. Follow category and offer links. Search, sort, filter, page and use browser history.
2. Open a product, change variants, select an unavailable option and check quantity limits. Add an available item, reload and test a valid coupon.
3. Register or sign in with a development account, check the merged cart, edit the profile, save a product and move it to the cart. Sign out and confirm another account has its own wishlist.
4. In an isolated development database, save an Indian address with a six-digit postal code. Compare shipping methods, check totals, place a COD order, open tracking and print the invoice. Test cancellation before shipment.
5. With a staff test account, check stock, order status, tracking and reports. Verify a regular customer cannot enter /admin.
6. With external test services configured, exercise password reset, email verification, successful payment, dismissal, failure and delayed capture. Confirm server status after refresh.

## Deployment

Build with `npm.cmd --prefix frontend run build`. Serve `frontend/dist` with fallback to index.html for browser routes. Start the configured Node service using `npm.cmd --prefix backend start`. Set up HTTPS, production origins, persistent upload storage, monitored PostgreSQL backups and the reservation cleanup job. Smoke-test authentication, address delivery and invoices on staging. Review store policies, contact details and payment reconciliation before launch. This version is restricted to test-mode online payments.
