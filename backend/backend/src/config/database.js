import pg from "pg";
import { getConfig } from "./env.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

let pool = null;

export function createPool(customConfig = null) {
  const config = customConfig || getConfig();
  const dbCfg = config.db;

  const poolConfig = dbCfg.connectionString
    ? {
        connectionString: dbCfg.connectionString,
        ssl: dbCfg.ssl ? { rejectUnauthorized: false } : false,
        min: dbCfg.poolMin,
        max: dbCfg.poolMax,
        idleTimeoutMillis: dbCfg.idleTimeoutMillis,
        connectionTimeoutMillis: dbCfg.connectionTimeoutMillis,
      }
    : {
        host: dbCfg.host,
        port: dbCfg.port,
        database: dbCfg.database,
        user: dbCfg.user,
        password: dbCfg.password,
        ssl: dbCfg.ssl ? { rejectUnauthorized: false } : false,
        min: dbCfg.poolMin,
        max: dbCfg.poolMax,
        idleTimeoutMillis: dbCfg.idleTimeoutMillis,
        connectionTimeoutMillis: dbCfg.connectionTimeoutMillis,
      };

  const createdPool = new Pool(poolConfig);

  createdPool.on("error", (err) => {
    logger.error("Unexpected PostgreSQL idle client error", { message: err.message });
  });

  return createdPool;
}

export function getPool() {
  if (!pool) {
    pool = createPool();
  }
  return pool;
}

export function setPool(nextPool) {
  pool = nextPool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      logger.error("Failed to rollback database transaction", { message: rollbackErr.message });
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function validateDatabaseConnection() {
  const res = await getPool().query("SELECT current_database() AS database_name, NOW() AS server_time");
  return res.rows[0];
}

export async function closePool() {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
  }
}
