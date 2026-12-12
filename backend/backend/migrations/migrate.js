import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { getConfig } from "../src/config/env.js";
import { createPool, closePool, getPool, setPool } from "../src/config/database.js";
import { logger } from "../src/utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function ensureDatabaseExists(config = getConfig()) {
  if (config.db.connectionString) {
    return;
  }
  const dbName = config.db.database;
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Unsafe database name: ${dbName}`);
  }

  const adminPool = new pg.Pool({
    host: config.db.host,
    port: config.db.port,
    database: "postgres",
    user: config.db.user,
    password: config.db.password,
    ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: config.db.connectionTimeoutMillis,
  });

  try {
    const existing = await adminPool.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [dbName]
    );
    if (existing.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      logger.info("Created PostgreSQL database", { database: dbName });
    }
  } finally {
    await adminPool.end();
  }
}

export async function runMigrations(targetPool = null, { migrationsDir = __dirname } = {}) {
  const activePool = targetPool || getPool();

  await activePool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const entries = await fs.readdir(migrationsDir);
  const sqlFiles = entries.filter((name) => name.endsWith(".sql")).sort();

  const appliedResult = await activePool.query("SELECT filename FROM schema_migrations");
  const applied = new Set(appliedResult.rows.map((row) => row.filename));

  const newlyApplied = [];

  for (const filename of sqlFiles) {
    if (applied.has(filename)) continue;

    const sql = await fs.readFile(path.join(migrationsDir, filename), "utf8");
    const client = await activePool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [filename]);
      await client.query("COMMIT");
      newlyApplied.push(filename);
      logger.info("Applied database migration", { filename });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw new Error(`Migration ${filename} failed: ${err.message}`, { cause: err });
    } finally {
      client.release();
    }
  }

  return {
    totalFiles: sqlFiles.length,
    newlyApplied,
    alreadyApplied: sqlFiles.length - newlyApplied.length,
  };
}

export async function getMigrationStatus(targetPool = null, { migrationsDir = __dirname } = {}) {
  const activePool = targetPool || getPool();
  const entries = await fs.readdir(migrationsDir);
  const sqlFiles = entries.filter((name) => name.endsWith(".sql")).sort();

  const tableExists = await activePool.query(
    "SELECT to_regclass('public.schema_migrations') AS tbl"
  );
  let appliedMap = new Map();
  if (tableExists.rows[0]?.tbl) {
    const rows = await activePool.query(
      "SELECT filename, applied_at FROM schema_migrations ORDER BY filename ASC"
    );
    appliedMap = new Map(rows.rows.map((r) => [r.filename, r.applied_at]));
  }

  return sqlFiles.map((filename) => ({
    filename,
    applied: appliedMap.has(filename),
    appliedAt: appliedMap.get(filename) || null,
  }));
}

async function cli() {
  const args = new Set(process.argv.slice(2));
  const config = getConfig();

  if (args.has("--init-db")) {
    await ensureDatabaseExists(config);
  }

  const pool = createPool(config);
  setPool(pool);

  try {
    if (args.has("--status")) {
      const status = await getMigrationStatus(pool);
      console.table(status);
    } else {
      const summary = await runMigrations(pool);
      console.log("Migration summary:", JSON.stringify(summary));
    }
  } finally {
    await closePool();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  cli().catch((err) => {
    console.error("Migration error:", err.message);
    process.exit(1);
  });
}
