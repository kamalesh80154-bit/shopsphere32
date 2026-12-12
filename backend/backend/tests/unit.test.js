import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildConfig, resetConfigCache } from "../src/config/env.js";
import { detectImageSignature } from "../src/middleware/upload.js";
import { computeDiscountPaise } from "../src/services/couponService.js";
import { computeOrderPricing } from "../src/services/pricingService.js";
import { validateDeliveryAddress } from "../src/services/shippingService.js";
import { redactSensitive } from "../src/utils/logger.js";
import { calculateBps, toPaise, toRupees } from "../src/utils/money.js";
import { buildOpenApiSpec } from "../docs/openapi.js";
import { createApp } from "../src/app.js";

describe("Unit tests: Environment, Pricing, Coupons, Uploads, Security, App wiring", () => {
  const prevEnv = { ...process.env };

  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.PORT = "3099";
    process.env.FRONTEND_URL = "http://localhost:5173";
    process.env.JWT_ACCESS_SECRET = "unit_test_access_secret_key_1234567890";
    process.env.JWT_REFRESH_SECRET = "unit_test_refresh_secret_key_1234567890";
    resetConfigCache();
  });

  afterAll(() => {
    process.env = prevEnv;
    resetConfigCache();
  });

  it("builds valid config using client_url fallback from existing .env", () => {
    const cfg = buildConfig({
      NODE_ENV: "development",
      PORT: "3000",
      client_url: "http://localhost:5173",
      JWT_ACCESS_SECRET: "dev_access_secret_1234567890",
      JWT_REFRESH_SECRET: "dev_refresh_secret_1234567890",
    });

    expect(cfg.port).toBe(3000);
    expect(cfg.cors.origins).toEqual(["http://localhost:5173"]);
    expect(cfg.db.database).toBe("shopsphere_dev");
  });

  it("rejects weak secrets and missing Razorpay config in production", () => {
    expect(() =>
      buildConfig({
        NODE_ENV: "production",
        PORT: "3000",
        FRONTEND_URL: "https://shop.example.com",
        JWT_ACCESS_SECRET: "short",
        JWT_REFRESH_SECRET: "short",
      })
    ).toThrow(/Invalid environment configuration/);
  });

  it("computes INR minor-unit pricing with proportional discount, tax, and shipping threshold", () => {
    expect(toPaise(199.99)).toBe(19999);
    expect(toRupees(19999)).toBe(199.99);
    expect(calculateBps(10000, 1800)).toBe(1800);

    const pricing = computeOrderPricing({
      items: [
        { unitPricePaise: 50000, quantity: 2, taxRateBps: 1800 },
      ],
      discountPaise: 10000,
      shippingMethod: "standard",
    });

    expect(pricing.subtotalPaise).toBe(100000);
    expect(pricing.discountPaise).toBe(10000);
    expect(pricing.taxPaise).toBe(16200);
    expect(pricing.shippingPaise).toBe(7900);
    expect(pricing.totalPaise).toBe(114100);
  });

  it("computes percentage coupons with max cap and fixed coupons capped at subtotal", () => {
    const pctCoupon = {
      discount_type: "percentage",
      discount_value: 20,
      max_discount_paise: 50000,
    };
    expect(computeDiscountPaise(pctCoupon, 400000)).toBe(50000);
    expect(computeDiscountPaise(pctCoupon, 100000)).toBe(20000);

    const fixedCoupon = {
      discount_type: "fixed",
      discount_value: 25000,
      max_discount_paise: null,
    };
    expect(computeDiscountPaise(fixedCoupon, 15000)).toBe(15000);
  });

  it("validates image magic bytes and rejects spoofed buffers", () => {
    expect(detectImageSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(
      "image/jpeg"
    );
    expect(
      detectImageSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))
    ).toBe("image/png");
    expect(detectImageSignature(Buffer.from("RIFF1234WEBP"))).toBe("image/webp");
    expect(detectImageSignature(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });

  it("redacts sensitive credentials and Bearer tokens from logs", () => {
    const redacted = redactSensitive({
      password: "MySecretPassword",
      authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
      nested: { note: "Authorization: Bearer abc.def.ghi" },
    });

    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.nested.note).toContain("[REDACTED]");
  });

  it("validates Indian postal PIN codes and OpenAPI spec endpoints", () => {
    expect(validateDeliveryAddress({ country: "IN", postalCode: "560038" }).valid).toBe(true);
    expect(validateDeliveryAddress({ country: "IN", postalCode: "5600" }).valid).toBe(false);

    const spec = buildOpenApiSpec("http://localhost:3000");
    expect(spec.openapi).toBe("3.0.3");
    expect(spec.paths["/products"]).toBeDefined();
    expect(spec.paths["/checkout"]).toBeDefined();
    expect(spec.paths["/payments/webhook"]).toBeDefined();
  });

  it("constructs Express app, serves OpenAPI JSON, handles 404, and validates Express 5 query schemas", async () => {
    const app = createApp();
    expect(typeof app).toBe("function");

    const openApiRes = await request(app).get("/api/openapi.json");
    expect(openApiRes.status).toBe(200);
    expect(openApiRes.body.openapi).toBe("3.0.3");

    const notFoundRes = await request(app).get("/api/v1/does-not-exist");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.code).toBe("ROUTE_NOT_FOUND");

    // Validation middleware handles Express 5 read-only req.query cleanly
    const badProductQuery = await request(app).get("/api/v1/products?limit=9999");
    expect(badProductQuery.status).toBe(422);
    expect(badProductQuery.body.code).toBe("VALIDATION_ERROR");

    // Admin route blocks unauthenticated requests cleanly
    const unauthAdmin = await request(app).get("/api/v1/admin/dashboard");
    expect(unauthAdmin.status).toBe(401);
  });
});
