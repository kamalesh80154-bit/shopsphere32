import { randomUUID } from 'node:crypto';
const isolatedDatabase = 'shopsphere_qa_' + randomUUID().replaceAll('-', '');
import { loadEnvFiles, getConfig, resetConfigCache } from '../../src/config/env.js';
import { createPool, closePool, setPool, query } from '../../src/config/database.js';
import { ensureDatabaseExists, runMigrations } from '../../migrations/migrate.js';

export function configureTestEnv() {
  process.env.NODE_ENV = 'test';
  loadEnvFiles();
  process.env.DB_TEST_NAME = isolatedDatabase;
  process.env.DATABASE_URL = '';

  process.env.PORT = process.env.PORT || '3099';
  process.env.FRONTEND_URL =
    process.env.FRONTEND_URL || process.env.client_url || 'http://localhost:5173';
  process.env.JWT_ACCESS_SECRET =
    process.env.JWT_ACCESS_SECRET || 'test_access_secret_key_for_vitest_only_12345';
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || 'test_refresh_secret_key_for_vitest_only_12345';
  process.env.RAZORPAY_WEBHOOK_SECRET =
    process.env.RAZORPAY_WEBHOOK_SECRET || 'test_razorpay_webhook_secret_12345';
  process.env.RAZORPAY_KEY_ID = '';
  process.env.RAZORPAY_KEY_SECRET = '';
  process.env.SMTP_HOST = '';
  process.env.ENABLE_BACKGROUND_JOBS = 'false';
  process.env.CSRF_ENABLED = 'true';

  resetConfigCache();
  return getConfig();
}

export async function initTestDatabase() {
  const config = configureTestEnv();
  if (
    config.db.connectionString ||
    config.db.database !== isolatedDatabase ||
    config.email.isConfigured ||
    config.payment.razorpay.isConfigured
  )
    throw Error('Unsafe test configuration');
  await ensureDatabaseExists(config);
  const pool = createPool(config);
  setPool(pool);
  await runMigrations(pool);
  return pool;
}

export async function truncateAllTables() {
  const db = await query('SELECT current_database() AS name');
  if (db.rows[0].name !== isolatedDatabase) throw Error('Not an isolated test database');
  await query(`
    TRUNCATE TABLE
      audit_logs,
      notifications,
      wishlists,
      reviews,
      shipments,
      webhook_events,
      refunds,
      payments,
      coupon_usages,
      inventory_movements,
      order_items,
      orders,
      cart_items,
      carts,
      coupons,
      inventory,
      product_variants,
      product_images,
      products,
      categories,
      refresh_tokens,
      user_addresses,
      users
    RESTART IDENTITY CASCADE;
  `);
}

export async function teardownTestDatabase() {
  await closePool();
}
