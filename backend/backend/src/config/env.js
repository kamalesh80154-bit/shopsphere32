import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..", "..", "..");
const BACKEND_DIR = path.resolve(__dirname, "..", "..");

let envLoaded = false;

export function loadEnvFiles() {
  if (envLoaded) return;
  const candidatePaths =
    process.env.NODE_ENV === "test"
      ? [
          path.join(BACKEND_DIR, ".env.test"),
          path.join(ROOT_DIR, ".env.test"),
          path.join(BACKEND_DIR, ".env"),
          path.join(ROOT_DIR, ".env"),
        ]
      : [
          path.join(BACKEND_DIR, ".env"),
          path.join(ROOT_DIR, ".env"),
        ];

  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
  envLoaded = true;
}

const booleanString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    const normalized = val.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_NAME: z.string().trim().min(1).default("ShopSphere Backend"),
    APP_URL: z.string().trim().url().default("http://localhost:3000"),
    LOG_LEVEL: z.enum(["error", "warn", "info", "debug"]).default("info"),

    FRONTEND_URL: z.string().trim().optional(),
    client_url: z.string().trim().optional(),
    CORS_ALLOW_CREDENTIALS: booleanString.default(true),

    DATABASE_URL: z.string().trim().optional(),
    DB_HOST: z.string().trim().default("localhost"),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
    DB_NAME: z.string().trim().default("shopsphere_dev"),
    DB_TEST_NAME: z.string().trim().default("shopsphere_test"),
    DB_USER: z.string().trim().default("postgres"),
    DB_PASSWORD: z.string().optional(),
    DB_SSL: booleanString.default(false),
    DB_POOL_MIN: z.coerce.number().int().min(0).max(50).default(2),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),
    DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).default(5000),

    JWT_ACCESS_SECRET: z.string().min(16, "JWT_ACCESS_SECRET must be at least 16 characters"),
    JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET must be at least 16 characters"),
    JWT_ACCESS_EXPIRES_IN: z.string().trim().default("15m"),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

    COOKIE_SECURE: booleanString.optional(),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    COOKIE_DOMAIN: z.string().trim().optional(),
    CSRF_ENABLED: booleanString.default(true),

    MAX_LOGIN_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
    LOCK_DURATION_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(3).default(20),

    DEFAULT_CURRENCY: z.string().trim().length(3).default("INR"),
    DEFAULT_TAX_RATE_BPS: z.coerce.number().int().min(0).max(5000).default(1800),
    SHIPPING_FLAT_RATE_PAISE: z.coerce.number().int().min(0).default(7900),
    SHIPPING_FREE_THRESHOLD_PAISE: z.coerce.number().int().min(0).default(99900),
    RESERVATION_TTL_MINUTES: z.coerce.number().int().min(1).max(120).default(15),

    PAYMENT_PROVIDER: z.enum(["razorpay"]).default("razorpay"),
    RAZORPAY_KEY_ID: z.string().trim().optional().default(""),
    RAZORPAY_KEY_SECRET: z.string().trim().optional().default(""),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(""),

    EMAIL_FROM: z.string().trim().default("ShopSphere <no-reply@shopsphere.local>"),
    SMTP_HOST: z.string().trim().optional().default(""),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanString.default(false),
    SMTP_USER: z.string().trim().optional().default(""),
    SMTP_PASS: z.string().optional().default(""),

    UPLOAD_DRIVER: z.enum(["local", "s3"]).default("local"),
    UPLOAD_DIR: z.string().trim().default("backend/uploads"),
    MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().min(1024).max(20971520).default(5242880),
    S3_BUCKET: z.string().trim().optional().default(""),
    S3_REGION: z.string().trim().optional().default(""),
    S3_ENDPOINT: z.string().trim().optional().default(""),
    S3_PUBLIC_BASE_URL: z.string().trim().optional().default(""),

    ENABLE_BACKGROUND_JOBS: booleanString.default(true),
    RESERVATION_CLEANUP_INTERVAL_MS: z.coerce.number().int().min(5000).default(60000),
  })
  .superRefine((data, ctx) => {
    const vercelUrl =
      process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
    const frontendOrigin =
      data.FRONTEND_URL || data.client_url || (vercelUrl ? `https://${vercelUrl}` : "");
    if (!frontendOrigin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["FRONTEND_URL"],
        message: "FRONTEND_URL (or client_url) is required for CORS configuration",
      });
    }

    if (!data.DATABASE_URL && !data.DB_PASSWORD && data.NODE_ENV === "production") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "DATABASE_URL or DB_PASSWORD is required in production",
      });
    }

    if (data.NODE_ENV === "production") {
      if (data.JWT_ACCESS_SECRET.length < 32 || data.JWT_ACCESS_SECRET.includes("replace_with")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_ACCESS_SECRET"],
          message: "Production JWT_ACCESS_SECRET must be at least 32 characters and non-default",
        });
      }
      if (data.JWT_REFRESH_SECRET.length < 32 || data.JWT_REFRESH_SECRET.includes("replace_with")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_REFRESH_SECRET"],
          message: "Production JWT_REFRESH_SECRET must be at least 32 characters and non-default",
        });
      }
      const hasAnyRazorpay = Boolean(
        data.RAZORPAY_KEY_ID || data.RAZORPAY_KEY_SECRET || data.RAZORPAY_WEBHOOK_SECRET
      );
      if (
        hasAnyRazorpay &&
        (!data.RAZORPAY_KEY_ID || !data.RAZORPAY_KEY_SECRET || !data.RAZORPAY_WEBHOOK_SECRET)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["RAZORPAY_KEY_ID"],
          message:
            "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET must all be set when Razorpay is enabled",
        });
      }
    }
  });

export function buildConfig(rawEnv = process.env) {
  loadEnvFiles();
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  const data = parsed.data;
  const vercelOrigins = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]
    .filter(Boolean)
    .map((host) => (host.startsWith("http") ? host : `https://${host}`).replace(/\/$/, ""));

  const rawOrigins =
    data.FRONTEND_URL ||
    data.client_url ||
    vercelOrigins[0] ||
    "http://localhost:5173";
  const corsOrigins = Array.from(
    new Set([
      ...rawOrigins
        .split(",")
        .map((o) => o.trim().replace(/\/$/, ""))
        .filter(Boolean),
      ...vercelOrigins,
    ])
  );

  const isProduction = data.NODE_ENV === "production";
  const isVercel = process.env.VERCEL === "1";
  const hasExplicitFrontendUrl = Boolean(rawEnv.FRONTEND_URL || rawEnv.client_url);
  const resolvedAppUrl =
    rawEnv.APP_URL ||
    (!isVercel
      ? data.APP_URL
      : vercelOrigins[0] || data.APP_URL);
  const resolvedCookieSameSite =
    rawEnv.COOKIE_SAME_SITE ||
    (isVercel && isProduction ? "none" : data.COOKIE_SAME_SITE);
  const databaseName = data.NODE_ENV === "test" ? data.DB_TEST_NAME : data.DB_NAME;

  return {
    rootDir: ROOT_DIR,
    backendDir: BACKEND_DIR,
    nodeEnv: data.NODE_ENV,
    isProduction,
    isVercel,
    hasExplicitFrontendUrl,
    isTest: data.NODE_ENV === "test",
    port: data.PORT,
    appName: data.APP_NAME,
    appUrl: resolvedAppUrl,
    logLevel: data.LOG_LEVEL,
    cors: {
      origins: corsOrigins,
      primaryOrigin: corsOrigins[0],
      allowCredentials: data.CORS_ALLOW_CREDENTIALS,
      allowVercelPreviews: isVercel && !hasExplicitFrontendUrl,
    },
    db: {
      connectionString: data.DATABASE_URL || null,
      host: data.DB_HOST,
      port: data.DB_PORT,
      database: databaseName,
      user: data.DB_USER,
      password: data.DB_PASSWORD ?? "",
      ssl:
        data.DB_SSL ||
        Boolean(data.DATABASE_URL && /sslmode=(require|verify-ca|verify-full)/i.test(data.DATABASE_URL)),
      poolMin: data.DB_POOL_MIN,
      poolMax: data.DB_POOL_MAX,
      idleTimeoutMillis: data.DB_IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: data.DB_CONNECTION_TIMEOUT_MS,
    },
    auth: {
      accessSecret: data.JWT_ACCESS_SECRET,
      refreshSecret: data.JWT_REFRESH_SECRET,
      accessExpiresIn: data.JWT_ACCESS_EXPIRES_IN,
      refreshExpiresDays: data.JWT_REFRESH_EXPIRES_DAYS,
      bcryptRounds: data.NODE_ENV === "test" ? Math.min(data.BCRYPT_ROUNDS, 6) : data.BCRYPT_ROUNDS,
      cookieSecure: data.COOKIE_SECURE ?? isProduction,
      cookieSameSite: resolvedCookieSameSite,
      cookieDomain: data.COOKIE_DOMAIN || undefined,
      csrfEnabled: data.CSRF_ENABLED,
      maxLoginAttempts: data.MAX_LOGIN_ATTEMPTS,
      lockDurationMinutes: data.LOCK_DURATION_MINUTES,
    },
    rateLimit: {
      windowMs: data.RATE_LIMIT_WINDOW_MS,
      max: data.RATE_LIMIT_MAX,
      authMax: data.AUTH_RATE_LIMIT_MAX,
    },
    commerce: {
      currency: data.DEFAULT_CURRENCY.toUpperCase(),
      defaultTaxRateBps: data.DEFAULT_TAX_RATE_BPS,
      shippingFlatRatePaise: data.SHIPPING_FLAT_RATE_PAISE,
      shippingFreeThresholdPaise: data.SHIPPING_FREE_THRESHOLD_PAISE,
      reservationTtlMinutes: data.RESERVATION_TTL_MINUTES,
    },
    payment: {
      provider: data.PAYMENT_PROVIDER,
      razorpay: {
        keyId: data.RAZORPAY_KEY_ID,
        keySecret: data.RAZORPAY_KEY_SECRET,
        webhookSecret: data.RAZORPAY_WEBHOOK_SECRET,
        isConfigured: Boolean(data.RAZORPAY_KEY_ID && data.RAZORPAY_KEY_SECRET),
      },
    },
    email: {
      from: data.EMAIL_FROM,
      host: data.SMTP_HOST,
      port: data.SMTP_PORT,
      secure: data.SMTP_SECURE,
      user: data.SMTP_USER,
      pass: data.SMTP_PASS,
      isConfigured: Boolean(data.SMTP_HOST && data.SMTP_USER && data.SMTP_PASS),
    },
    upload: {
      driver: data.UPLOAD_DRIVER,
      dir: rawEnv.UPLOAD_DIR
        ? path.isAbsolute(data.UPLOAD_DIR)
          ? data.UPLOAD_DIR
          : path.join(ROOT_DIR, data.UPLOAD_DIR)
        : isVercel
          ? "/tmp/uploads"
          : path.join(ROOT_DIR, data.UPLOAD_DIR),
      maxSizeBytes: data.MAX_UPLOAD_SIZE_BYTES,
      s3: {
        bucket: data.S3_BUCKET,
        region: data.S3_REGION,
        endpoint: data.S3_ENDPOINT,
        publicBaseUrl: data.S3_PUBLIC_BASE_URL,
      },
    },
    jobs: {
      enabled: data.ENABLE_BACKGROUND_JOBS && data.NODE_ENV !== "test" && !isVercel,
      reservationCleanupIntervalMs: data.RESERVATION_CLEANUP_INTERVAL_MS,
    },
  };
}

let cachedConfig = null;

export function getConfig() {
  if (!cachedConfig) {
    cachedConfig = buildConfig();
  }
  return cachedConfig;
}

export function resetConfigCache() {
  cachedConfig = null;
}
