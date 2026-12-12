import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getConfig } from "../src/config/env.js";
import { query, withTransaction } from "../src/config/database.js";
import { releaseExpiredReservations } from "../src/jobs/reservationCleanupJob.js";
import { computeHmacSha256Hex } from "../src/utils/crypto.js";
import {
  initTestDatabase,
  teardownTestDatabase,
  truncateAllTables,
} from "./helpers/testSetup.js";

let app;

async function createUserDirect({
  fullName,
  email,
  password,
  role = "customer",
}) {
  const hash = await bcrypt.hash(password, 6);
  const res = await query(
    `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, '+919876543210', $3, $4, TRUE, TRUE)
     RETURNING id, email, role, full_name`,
    [fullName, email, hash, role]
  );
  return res.rows[0];
}

async function loginAs(email, password) {
  const res = await request(app)
    .post("/api/v1/auth/login")
    .send({ email, password });
  expect(res.status).toBe(200);
  return {
    accessToken: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
    user: res.body.data.user,
    cookies: res.headers["set-cookie"],
  };
}

async function seedCatalogFixture(adminToken) {
  const catRes = await request(app)
    .post("/api/v1/categories")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Audio Gear",
      slug: "audio-gear",
      description: "Headphones and speakers",
    });
  expect(catRes.status).toBe(201);
  const category = catRes.body.data;

  const prodRes = await request(app)
    .post("/api/v1/products")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      categoryId: category.id,
      name: "Studio Monitor Headphones",
      sku: "AUD-STUDIO-100",
      shortDescription: "Reference studio sound",
      brand: "SonicLab",
      pricePaise: 50000, // Rs 500
      taxRateBps: 1800,
      isFeatured: true,
      initialStock: 5,
      lowStockThreshold: 2,
      images: [{ url: "https://example.com/headphones.jpg", isPrimary: true }],
    });
  expect(prodRes.status).toBe(201);
  const product = prodRes.body.data;

  const prod2Res = await request(app)
    .post("/api/v1/products")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      categoryId: category.id,
      name: "Pro Earbuds Variant Edition",
      sku: "AUD-PRO-200",
      brand: "SonicLab",
      pricePaise: 120000,
      taxRateBps: 1800,
      variants: [
        {
          sku: "AUD-PRO-200-BLK",
          title: "Matte Black",
          attributes: { color: "Black" },
          pricePaise: 120000,
          initialStock: 10,
        },
      ],
    });
  expect(prod2Res.status).toBe(201);

  return {
    category,
    product,
    variantProduct: prod2Res.body.data,
  };
}

describe("Integration tests: Complete E-Commerce Backend", () => {
  beforeAll(async () => {
    await initTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("validates server startup, DB health check, CORS headers, and 404 handler", async () => {
    const health = await request(app).get("/health").set("Origin", "http://localhost:5173");
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
    expect(health.body.data.database).toBe(getConfig().db.database);
    expect(health.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const v1Health = await request(app).get("/api/v1/health");
    expect(v1Health.status).toBe(200);

    const notFound = await request(app).get("/api/v1/nonexistent-endpoint");
    expect(notFound.status).toBe(404);
    expect(notFound.body.success).toBe(false);
    expect(notFound.body.code).toBe("ROUTE_NOT_FOUND");
  });

  it("handles registration, hashing, verification, login, refresh rotation, reuse detection, reset, and deactivation", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Priya Nair",
      email: "priya@example.com",
      password: "Password123",
      phone: "+919811112222",
      role: "admin", // Must be rejected by strict schema (mass assignment protection)
    });
    expect(reg.status).toBe(422);

    const validReg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Priya Nair",
      email: "priya@example.com",
      password: "Password123",
      phone: "+919811112222",
    });
    expect(validReg.status).toBe(201);
    expect(validReg.body.data.user.role).toBe("customer");
    expect(validReg.body.data.accessToken).toBeTruthy();

    // Password stored hashed, never plaintext
    const dbUser = await query("SELECT password_hash FROM users WHERE email = $1", [
      "priya@example.com",
    ]);
    expect(dbUser.rows[0].password_hash).not.toBe("Password123");
    expect(dbUser.rows[0].password_hash.startsWith("$2")).toBe(true);

    // Duplicate email rejected
    const dupReg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Priya Duplicate",
      email: "PRIYA@example.com",
      password: "Password123",
    });
    expect(dupReg.status).toBe(409);

    // Email verification
    const verifyRes = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ token: validReg.body.data.verificationToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.isEmailVerified).toBe(true);

    // Refresh token rotation
    const refresh1 = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: validReg.body.data.refreshToken });
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.refreshToken).not.toBe(validReg.body.data.refreshToken);

    // Reusing old rotated refresh token triggers family revocation
    const reuseAttempt = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: validReg.body.data.refreshToken });
    expect(reuseAttempt.status).toBe(401);
    expect(reuseAttempt.body.code).toBe("TOKEN_REUSE_DETECTED");

    const invalidatedNewToken = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: refresh1.body.data.refreshToken });
    expect(invalidatedNewToken.status).toBe(401);

    // Forgot & reset password
    const forgot = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "priya@example.com" });
    expect(forgot.status).toBe(200);

    const reset = await request(app).post("/api/v1/auth/reset-password").send({
      token: forgot.body.data.resetToken,
      newPassword: "NewPassword456",
    });
    expect(reset.status).toBe(200);

    const loginNew = await loginAs("priya@example.com", "NewPassword456");

    // Account deactivation
    const deact = await request(app)
      .post("/api/v1/auth/deactivate")
      .set("Authorization", `Bearer ${loginNew.accessToken}`)
      .send({ password: "NewPassword456" });
    expect(deact.status).toBe(200);

    const blockedLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "priya@example.com", password: "NewPassword456" });
    expect(blockedLogin.status).toBe(403);
  });

  it("enforces brute-force login lockout and CSRF cookie validation", async () => {
    await createUserDirect({
      fullName: "Brute Target",
      email: "target@example.com",
      password: "Password123",
    });

    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "target@example.com", password: "WrongPassword1" });
      expect(bad.status).toBe(401);
    }

    const locked = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "target@example.com", password: "Password123" });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe("ACCOUNT_LOCKED");

    // Cookie auth requires CSRF header on state-changing routes
    await createUserDirect({
      fullName: "Cookie User",
      email: "cookie@example.com",
      password: "Password123",
    });
    const session = await loginAs("cookie@example.com", "Password123");
    const csrfFail = await request(app)
      .patch("/api/v1/auth/me")
      .set("Cookie", session.cookies)
      .send({ fullName: "Updated Name" });
    expect(csrfFail.status).toBe(403);
    expect(csrfFail.body.code).toBe("CSRF_TOKEN_INVALID");
  });

  it("enforces customer ownership and admin-only route authorization", async () => {
    await createUserDirect({
      fullName: "Customer A",
      email: "custA@example.com",
      password: "Password123",
    });
    await createUserDirect({
      fullName: "Customer B",
      email: "custB@example.com",
      password: "Password123",
    });
    await createUserDirect({
      fullName: "Admin User",
      email: "admin@example.com",
      password: "Password123",
      role: "admin",
    });

    const custA = await loginAs("custA@example.com", "Password123");
    const custB = await loginAs("custB@example.com", "Password123");
    const admin = await loginAs("admin@example.com", "Password123");

    // Customer blocked from admin routes & catalog creation
    const adminDashBlocked = await request(app)
      .get("/api/v1/admin/dashboard")
      .set("Authorization", `Bearer ${custA.accessToken}`);
    expect(adminDashBlocked.status).toBe(403);

    const createCatBlocked = await request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${custA.accessToken}`)
      .send({ name: "Unauthorized" });
    expect(createCatBlocked.status).toBe(403);

    // Customer A creates address; Customer B cannot modify or delete it
    const addrRes = await request(app)
      .post("/api/v1/users/me/addresses")
      .set("Authorization", `Bearer ${custA.accessToken}`)
      .send({
        recipientName: "Customer A",
        phone: "+919800001111",
        line1: "12 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
      });
    expect(addrRes.status).toBe(201);
    const addrId = addrRes.body.data.id;

    const custBEdit = await request(app)
      .patch(`/api/v1/users/me/addresses/${addrId}`)
      .set("Authorization", `Bearer ${custB.accessToken}`)
      .send({ city: "Mumbai" });
    expect(custBEdit.status).toBe(404);

    // Admin allowed
    const adminDash = await request(app)
      .get("/api/v1/admin/dashboard")
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(adminDash.status).toBe(200);
  });

  it("supports category & product CRUD, filtering, pagination, image magic-byte upload, and safe category/product deletion", async () => {
    await createUserDirect({
      fullName: "Admin",
      email: "admin@example.com",
      password: "Password123",
      role: "admin",
    });
    const admin = await loginAs("admin@example.com", "Password123");
    const { category, product } = await seedCatalogFixture(admin.accessToken);

    // Prevent deleting category while it still has products
    const delCatBlocked = await request(app)
      .delete(`/api/v1/categories/${category.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(delCatBlocked.status).toBe(409);
    expect(delCatBlocked.body.code).toBe("CATEGORY_HAS_PRODUCTS");

    // Product listing pagination, search, price range, sort, featured
    const listRes = await request(app)
      .get("/api/v1/products")
      .query({ search: "Headphones", minPrice: 100, maxPrice: 1000, inStock: "true", page: 1, limit: 5 });
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.pagination.total).toBe(1);

    const featured = await request(app).get("/api/v1/products/featured");
    expect(featured.status).toBe(200);
    expect(featured.body.data.length).toBeGreaterThanOrEqual(1);

    const detail = await request(app).get(`/api/v1/products/${product.slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.availableStock).toBe(5);

    const related = await request(app).get(`/api/v1/products/${product.id}/related`);
    expect(related.status).toBe(200);
    expect(related.body.data).toHaveLength(1);

    // Reject spoofed file upload (non-PNG bytes with .png filename)
    const spoofUpload = await request(app)
      .post(`/api/v1/products/${product.id}/images`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .attach("image", Buffer.from("not-an-image"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(spoofUpload.status).toBe(400);
    expect(spoofUpload.body.code).toBe("INVALID_IMAGE_SIGNATURE");

    // Accept valid PNG header bytes
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const validUpload = await request(app)
      .post(`/api/v1/products/${product.id}/images`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .attach("image", validPng, {
        filename: "real.png",
        contentType: "image/png",
      });
    expect(validUpload.status).toBe(201);
    expect(validUpload.body.data.storageProvider).toBe("local");

    // Cleanup uploaded file by deleting image
    const delImg = await request(app)
      .delete(`/api/v1/products/${product.id}/images/${validUpload.body.data.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(delImg.status).toBe(200);
  });

  it("handles cart server-side calculations, guest merge, checkout, Razorpay signature verification, webhook idempotency, refunds, and reviews", async () => {
    await createUserDirect({
      fullName: "Admin",
      email: "admin@example.com",
      password: "Password123",
      role: "admin",
    });
    await createUserDirect({
      fullName: "Buyer",
      email: "buyer@example.com",
      password: "Password123",
    });

    const admin = await loginAs("admin@example.com", "Password123");
    const buyer = await loginAs("buyer@example.com", "Password123");
    const { product, variantProduct } = await seedCatalogFixture(admin.accessToken);

    // Create coupon
    const couponRes = await request(app)
      .post("/api/v1/admin/coupons")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        code: "SAVE10",
        discountType: "percentage",
        discountValue: 10,
        minOrderPaise: 50000,
        maxDiscountPaise: 20000,
        usageLimit: 10,
        perUserLimit: 1,
      });
    expect(couponRes.status).toBe(201);

    // Guest adds to cart and then merges into buyer account
    const guestAdd = await request(app).post("/api/v1/cart/items").send({
      productId: product.id,
      quantity: 2, // 2 * 50000 = 100000 paise
    });
    expect(guestAdd.status).toBe(201);
    const guestToken = guestAdd.body.data.guestCartToken;
    expect(guestToken).toBeTruthy();

    // Variant product requires variantId
    const missingVariant = await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ productId: variantProduct.id, quantity: 1 });
    expect(missingVariant.status).toBe(400);
    expect(missingVariant.body.code).toBe("VARIANT_REQUIRED");

    // Merge guest cart into buyer
    const merged = await request(app)
      .post("/api/v1/cart/merge")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ guestCartToken: guestToken });
    expect(merged.status).toBe(200);
    expect(merged.body.data.itemCount).toBe(2);

    // Apply coupon on cart & verify server-side totals
    const withCoupon = await request(app)
      .post("/api/v1/cart/apply-coupon")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ code: "SAVE10" });
    expect(withCoupon.status).toBe(200);
    expect(withCoupon.body.data.subtotalPaise).toBe(100000);
    expect(withCoupon.body.data.discountPaise).toBe(10000); // 10%
    expect(withCoupon.body.data.taxPaise).toBe(16200); // 18% on 90000
    expect(withCoupon.body.data.shippingPaise).toBe(7900); // 90000 < 99900
    expect(withCoupon.body.data.totalPaise).toBe(114100);

    // Checkout with Idempotency-Key
    const addressPayload = {
      recipientName: "Buyer Name",
      phone: "+919876543210",
      line1: "100 Park Street",
      city: "Kolkata",
      state: "West Bengal",
      postalCode: "700016",
      country: "IN",
    };

    const changedTotal = await request(app)
      .post("/api/v1/checkout")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ shippingAddress: addressPayload, paymentMethod: "cod", expectedTotalPaise: 1 });
    expect(changedTotal.status).toBe(409);
    expect(changedTotal.body.code).toBe("CART_TOTAL_CHANGED");

    const checkout1 = await request(app)
      .post("/api/v1/checkout")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .set("Idempotency-Key", "idem-checkout-001")
      .send({ shippingAddress: addressPayload, paymentMethod: "razorpay" });
    expect(checkout1.status).toBe(201);
    expect(checkout1.body.data.order.totalPaise).toBe(114100);
    expect(checkout1.body.data.order.status).toBe("pending_payment");

    // Idempotent replay returns exact same order without double reserving stock
    const checkoutReplay = await request(app)
      .post("/api/v1/checkout")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .set("Idempotency-Key", "idem-checkout-001")
      .send({ shippingAddress: addressPayload, paymentMethod: "razorpay" });
    expect(checkoutReplay.status).toBe(200);
    expect(checkoutReplay.body.data.idempotentReplay).toBe(true);
    expect(checkoutReplay.body.data.order.id).toBe(checkout1.body.data.order.id);

    // Available stock dropped from 5 to 3 (2 reserved)
    const prodCheck = await request(app).get(`/api/v1/products/${product.id}`);
    expect(prodCheck.body.data.availableStock).toBe(3);

    const orderId = checkout1.body.data.order.id;
    const rpOrderId = checkout1.body.data.paymentSession.providerOrderId;
    const anonymousFailure = await request(app)
      .post("/api/v1/payments/fail")
      .send({ orderId, razorpayOrderId: rpOrderId });
    expect(anonymousFailure.status).toBe(403);

    // Invalid Razorpay signature must be rejected
    const badVerify = await request(app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({
        orderId,
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: "pay_test_999",
        razorpaySignature: "0".repeat(64),
      });
    expect(badVerify.status).toBe(400);
    expect(badVerify.body.code).toBe("INVALID_PAYMENT_SIGNATURE");

    // Valid signature confirms order, commits stock, clears cart
    const validSig = computeHmacSha256Hex(
      getConfig().auth.accessSecret,
      `${rpOrderId}|pay_test_999`
    );
    const verifyOk = await request(app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({
        orderId,
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: "pay_test_999",
        razorpaySignature: validSig,
      });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.data.status).toBe("confirmed");
    expect(verifyOk.body.data.paymentStatus).toBe("paid");

    // Cart should now be empty
    const cartAfter = await request(app)
      .get("/api/v1/cart")
      .set("Authorization", `Bearer ${buyer.accessToken}`);
    expect(cartAfter.body.data.items).toHaveLength(0);

    // Webhook signature & duplicate protection
    const webhookBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_001",
            order_id: rpOrderId,
          },
        },
      },
    });
    const whSig = computeHmacSha256Hex(getConfig().payment.razorpay.webhookSecret, webhookBody);

    const badWh = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", "bad_signature")
      .send(webhookBody);
    expect(badWh.status).toBe(401);

    const wh1 = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", whSig)
      .set("x-razorpay-event-id", "evt_unique_1")
      .send(webhookBody);
    expect(wh1.status).toBe(200);
    expect(wh1.body.data.duplicate).toBe(false);

    const whDup = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", whSig)
      .set("x-razorpay-event-id", "evt_unique_1")
      .send(webhookBody);
    expect(whDup.status).toBe(200);
    expect(whDup.body.data.duplicate).toBe(true);

    // Verified purchase review + rating update
    const reviewRes = await request(app)
      .post(`/api/v1/products/${product.id}/reviews`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ rating: 5, title: "Crystal clear!", comment: "Awesome headphones." });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.data.isVerifiedPurchase).toBe(true);

    const revList = await request(app).get(`/api/v1/products/${product.id}/reviews`);
    expect(revList.status).toBe(200);
    expect(revList.body.data.summary.averageRating).toBe(5);
    expect(revList.body.data.summary.distribution["5"]).toBe(1);

    // Duplicate review rejected
    const dupReview = await request(app)
      .post(`/api/v1/products/${product.id}/reviews`)
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ rating: 4, comment: "Again" });
    expect(dupReview.status).toBe(409);

    // Wishlist duplicate prevention
    const w1 = await request(app)
      .post("/api/v1/wishlist")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ productId: product.id });
    expect(w1.status).toBe(201);

    const w2 = await request(app)
      .post("/api/v1/wishlist")
      .set("Authorization", `Bearer ${buyer.accessToken}`)
      .send({ productId: product.id });
    expect(w2.status).toBe(200);
    expect(w2.body.data).toHaveLength(1);

    // Invoice endpoint
    const inv = await request(app)
      .get(`/api/v1/orders/${orderId}/invoice`)
      .set("Authorization", `Bearer ${buyer.accessToken}`);
    expect(inv.status).toBe(200);
    expect(inv.body.data.summary.totalPaise).toBe(114100);

    // Admin updates shipment & processes refund + restock
    const shipUpd = await request(app)
      .patch(`/api/v1/admin/orders/${orderId}/shipment`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ carrier: "BlueDart", trackingNumber: "BD123456789", status: "shipped" });
    expect(shipUpd.status).toBe(200);
    expect(shipUpd.body.data.status).toBe("shipped");

    const paymentId = verifyOk.body.data.payments[0].id;
    const refundRes = await request(app)
      .post(`/api/v1/admin/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ reason: "Customer return approved", restock: true });
    expect(refundRes.status).toBe(201);

    // Stock restored back to 5 after full refund restock
    const stockAfterRefund = await request(app).get(`/api/v1/products/${product.id}`);
    expect(stockAfterRefund.body.data.availableStock).toBe(5);
  });

  it("prevents overselling under concurrent checkouts, rolls back failed transactions, and releases expired reservations", async () => {
    await createUserDirect({
      fullName: "Admin",
      email: "admin@example.com",
      password: "Password123",
      role: "admin",
    });
    await createUserDirect({
      fullName: "User One",
      email: "u1@example.com",
      password: "Password123",
    });
    await createUserDirect({
      fullName: "User Two",
      email: "u2@example.com",
      password: "Password123",
    });

    const admin = await loginAs("admin@example.com", "Password123");
    const u1 = await loginAs("u1@example.com", "Password123");
    const u2 = await loginAs("u2@example.com", "Password123");

    const { category } = await seedCatalogFixture(admin.accessToken);
    const scarceProd = await request(app)
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        categoryId: category.id,
        name: "Limited Edition DAC",
        sku: "DAC-LTD-1",
        pricePaise: 150000,
        initialStock: 3,
      });
    const scarceId = scarceProd.body.data.id;

    // Both users add 2 units each (total 4 requested vs only 3 available!)
    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${u1.accessToken}`)
      .send({ productId: scarceId, quantity: 2 });
    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${u2.accessToken}`)
      .send({ productId: scarceId, quantity: 2 });

    const addr = {
      recipientName: "Concurrent Tester",
      phone: "+919876543210",
      line1: "10 Race Lane",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      country: "IN",
    };

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/v1/checkout")
        .set("Authorization", `Bearer ${u1.accessToken}`)
        .send({ shippingAddress: addr, paymentMethod: "razorpay" }),
      request(app)
        .post("/api/v1/checkout")
        .set("Authorization", `Bearer ${u2.accessToken}`)
        .send({ shippingAddress: addr, paymentMethod: "razorpay" }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const invAfterRace = await query(
      "SELECT quantity_on_hand, quantity_reserved FROM inventory WHERE product_id = $1",
      [scarceId]
    );
    expect(invAfterRace.rows[0].quantity_on_hand).toBe(3);
    expect(invAfterRace.rows[0].quantity_reserved).toBe(2);

    // Simulate reservation expiry and run background cleanup job
    await query(
      "UPDATE orders SET reservation_expires_at = NOW() - INTERVAL '1 minute' WHERE status = 'pending_payment'"
    );
    const cleanup = await releaseExpiredReservations();
    expect(cleanup.releasedOrders).toBe(1);

    const invAfterCleanup = await query(
      "SELECT quantity_on_hand, quantity_reserved FROM inventory WHERE product_id = $1",
      [scarceId]
    );
    expect(invAfterCleanup.rows[0].quantity_on_hand).toBe(3);
    expect(invAfterCleanup.rows[0].quantity_reserved).toBe(0);

    // Explicit DB transaction rollback verification
    await expect(
      withTransaction(async (client) => {
        await client.query(
          "UPDATE inventory SET quantity_on_hand = 999 WHERE product_id = $1",
          [scarceId]
        );
        throw new Error("Simulated failure inside transaction");
      })
    ).rejects.toThrow("Simulated failure inside transaction");

    const invAfterRollback = await query(
      "SELECT quantity_on_hand FROM inventory WHERE product_id = $1",
      [scarceId]
    );
    expect(invAfterRollback.rows[0].quantity_on_hand).toBe(3);
  });
});
