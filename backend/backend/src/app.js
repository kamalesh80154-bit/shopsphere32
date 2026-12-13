import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { getConfig } from "./config/env.js";
import { validateDatabaseConnection } from "./config/database.js";
import { requireCsrfForCookies } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createApiRateLimiter } from "./middleware/rateLimiter.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import checkoutRoutes from "./routes/checkoutRoutes.js";
import couponRoutes from "./routes/couponRoutes.js";
import { createCustomerRouter, createWishlistRouter } from "./routes/customerRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import shippingRoutes from "./routes/shippingRoutes.js";
import { AppError } from "./utils/AppError.js";
import { sendSuccess } from "./utils/apiResponse.js";
import { buildOpenApiSpec } from "../docs/openapi.js";

export function createApp() {
  const config = getConfig();
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(requestIdMiddleware);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  app.use(compression());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        const normalizedOrigin = origin.replace(/\/$/, "");
        if (config.cors.origins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        if (
          config.cors.allowVercelPreviews &&
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalizedOrigin)
        ) {
          return callback(null, true);
        }
        return callback(AppError.forbidden("Origin not allowed by CORS", "CORS_NOT_ALLOWED"));
      },
      credentials: config.cors.allowCredentials,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "X-Cart-Token",
        "Idempotency-Key",
        "X-Request-Id",
      ],
    })
  );

  if (!config.isTest) {
    app.use(morgan(config.isProduction ? "combined" : "dev"));
  }

  // Preserve raw bytes exclusively on the Razorpay webhook endpoint for HMAC signature verification
  app.use((req, res, next) => {
    if (req.originalUrl.startsWith("/api/v1/payments/webhook")) {
      return next();
    }
    return express.json({ limit: "100kb" })(req, res, next);
  });

  app.use(express.urlencoded({ extended: true, limit: "100kb" }));
  app.use(cookieParser());

  // Serve locally uploaded product assets
  app.use(
    "/uploads",
    express.static(config.upload.dir, {
      maxAge: config.isProduction ? "7d" : 0,
      index: false,
    })
  );

  app.get("/", (_req, res) => {
    return sendSuccess(res, {
      message: `${config.appName} is running`,
      data: {
        name: config.appName,
        version: "1.0.0",
        docsUrl: "/api/docs",
        healthUrl: "/health",
        apiBaseUrl: "/api/v1",
      },
    });
  });

  const healthCheck = async (_req, res) => {
    try {
      const dbInfo = await validateDatabaseConnection();
      return sendSuccess(res, {
        message: "Service is healthy",
        data: {
          status: "ok",
          environment: config.nodeEnv,
          uptimeSeconds: Math.floor(process.uptime()),
          database: dbInfo.database_name,
          timestamp: new Date().toISOString(),
        },
      });
    } catch {
      return res.status(503).json({
        success: false,
        message: "Database connection check failed",
        code: "DATABASE_UNAVAILABLE",
      });
    }
  };

  app.get("/health", healthCheck);
  app.get("/api/v1/health", healthCheck);

  const openApiSpec = buildOpenApiSpec(config.appUrl);
  app.get("/api/openapi.json", (_req, res) => res.json(openApiSpec));
  const swaggerOptions = config.isVercel
    ? {
        customCssUrl: "https://unpkg.com/swagger-ui-dist@5.36.0/swagger-ui.css",
        customJs: [
          "https://unpkg.com/swagger-ui-dist@5.36.0/swagger-ui-bundle.js",
          "https://unpkg.com/swagger-ui-dist@5.36.0/swagger-ui-standalone-preset.js",
        ],
      }
    : undefined;
  app.use(
    "/api/docs",
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, swaggerOptions)
  );

  // Apply global API rate limiter & cookie CSRF protection on /api/v1
  app.use("/api/v1", createApiRateLimiter());
  app.use("/api/v1", requireCsrfForCookies);

  const publicCatalogCache = (req, res, next) => {
    if (req.method === "GET" && !req.headers.authorization && !req.cookies?.access_token) {
      res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    }
    next();
  };

  const customerRouter = createCustomerRouter();
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", customerRouter);
  app.use("/api/v1/customers", customerRouter);
  app.use("/api/v1/wishlist", createWishlistRouter());
  app.use("/api/v1/categories", publicCatalogCache, categoryRoutes);
  app.use("/api/v1/products", publicCatalogCache, productRoutes);
  app.use("/api/v1/reviews", reviewRoutes);
  app.use("/api/v1/cart", cartRoutes);
  app.use("/api/v1/coupons", couponRoutes);
  app.use("/api/v1/shipping", shippingRoutes);
  app.use("/api/v1/checkout", checkoutRoutes);
  app.use("/api/v1/orders", orderRoutes);
  app.use("/api/v1/payments", paymentRoutes);
  app.use("/api/v1/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
