export function buildOpenApiSpec(serverUrl = "http://localhost:3000") {
  return {
    openapi: "3.0.3",
    info: {
      title: "ShopSphere E-Commerce Backend API",
      version: "1.0.0",
      description:
        "Complete RESTful e-commerce backend with PostgreSQL transactions, JWT + HTTP-only cookie auth, CSRF protection, Razorpay payments & webhooks, inventory reservation, coupons, reviews, wishlist, and admin analytics.",
    },
    servers: [
      {
        url: `${serverUrl}/api/v1`,
        description: "Version 1 API",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
        CookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "access_token",
        },
      },
      schemas: {
        SuccessEnvelope: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Operation succeeded" },
            data: {},
            pagination: {
              type: "object",
              properties: {
                page: { type: "integer", example: 1 },
                limit: { type: "integer", example: 20 },
                total: { type: "integer", example: 42 },
                totalPages: { type: "integer", example: 3 },
              },
            },
          },
        },
        ErrorEnvelope: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Product not found" },
            code: { type: "string", example: "PRODUCT_NOT_FOUND" },
            details: { type: "array", items: { type: "object" } },
          },
        },
      },
    },
    tags: [
      { name: "Health" },
      { name: "Auth" },
      { name: "Customers" },
      { name: "Categories" },
      { name: "Products" },
      { name: "Cart" },
      { name: "Checkout & Orders" },
      { name: "Payments" },
      { name: "Reviews" },
      { name: "Wishlist" },
      { name: "Coupons" },
      { name: "Shipping" },
      { name: "Admin" },
    ],
    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Check backend and database health",
          responses: { 200: { description: "Healthy" }, 503: { description: "Database unreachable" } },
        },
      },
      "/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Register a customer account",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["fullName", "email", "password"],
                  properties: {
                    fullName: { type: "string", example: "Aarav Sharma" },
                    email: { type: "string", format: "email", example: "aarav@example.com" },
                    password: { type: "string", example: "SecurePass123" },
                    phone: { type: "string", example: "+919876543210" },
                  },
                },
              },
            },
          },
          responses: { 201: { description: "Account registered" }, 409: { description: "Email already exists" } },
        },
      },
      "/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Authenticate customer or admin",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["email", "password"],
                  properties: {
                    email: { type: "string", format: "email" },
                    password: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Authenticated" }, 401: { description: "Invalid credentials" } },
        },
      },
      "/auth/refresh": {
        post: { tags: ["Auth"], summary: "Rotate refresh token and obtain fresh access token", responses: { 200: { description: "Refreshed" } } },
      },
      "/auth/logout": {
        post: { tags: ["Auth"], summary: "Revoke refresh token and clear session cookies", responses: { 200: { description: "Logged out" } } },
      },
      "/auth/me": {
        get: { tags: ["Auth"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Get authenticated user profile", responses: { 200: { description: "Profile" } } },
        patch: { tags: ["Auth"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Update authenticated user profile", responses: { 200: { description: "Updated" } } },
      },
      "/auth/change-password": {
        post: { tags: ["Auth"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Change current password", responses: { 200: { description: "Changed" } } },
      },
      "/auth/forgot-password": {
        post: { tags: ["Auth"], summary: "Request password reset token", responses: { 200: { description: "Reset instructions dispatched" } } },
      },
      "/auth/reset-password": {
        post: { tags: ["Auth"], summary: "Reset password with token", responses: { 200: { description: "Password reset" } } },
      },
      "/auth/verify-email": {
        post: { tags: ["Auth"], summary: "Verify email address using token", responses: { 200: { description: "Verified" } } },
      },
      "/auth/deactivate": {
        post: { tags: ["Auth"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Deactivate own account", responses: { 200: { description: "Deactivated" } } },
      },
      "/users/me/addresses": {
        get: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "List saved addresses", responses: { 200: { description: "Addresses" } } },
        post: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Create saved address", responses: { 201: { description: "Created" } } },
      },
      "/users/me/addresses/{addressId}": {
        put: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Replace saved address", responses: { 200: { description: "Updated" } } },
        patch: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Update saved address", responses: { 200: { description: "Updated" } } },
        delete: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Delete saved address", responses: { 200: { description: "Deleted" } } },
      },
      "/users/me/addresses/{addressId}/default": {
        patch: { tags: ["Customers"], security: [{ BearerAuth: [] }, { CookieAuth: [] }], summary: "Set default shipping address", responses: { 200: { description: "Default set" } } },
      },
      "/categories": {
        get: { tags: ["Categories"], summary: "List active product categories", responses: { 200: { description: "Category list" } } },
        post: { tags: ["Categories"], security: [{ BearerAuth: [] }], summary: "Create category (Admin/Staff)", responses: { 201: { description: "Created" } } },
      },
      "/categories/{idOrSlug}": {
        get: { tags: ["Categories"], summary: "Get category by ID or slug", responses: { 200: { description: "Category" } } },
      },
      "/categories/{id}": {
        patch: { tags: ["Categories"], security: [{ BearerAuth: [] }], summary: "Update category (Admin/Staff)", responses: { 200: { description: "Updated" } } },
        delete: { tags: ["Categories"], security: [{ BearerAuth: [] }], summary: "Delete or archive category (Admin/Staff)", responses: { 200: { description: "Deleted/Archived" } } },
      },
      "/products": {
        get: {
          tags: ["Products"],
          summary: "List products with pagination, search, category, price, stock, and sorting",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 12 } },
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "minPrice", in: "query", schema: { type: "number" } },
            { name: "maxPrice", in: "query", schema: { type: "number" } },
            { name: "inStock", in: "query", schema: { type: "boolean" } },
            { name: "featured", in: "query", schema: { type: "boolean" } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "price_asc", "price_desc", "rating_desc", "featured", "name_asc"] } },
          ],
          responses: { 200: { description: "Paginated products" } },
        },
        post: { tags: ["Products"], security: [{ BearerAuth: [] }], summary: "Create product (Admin/Staff)", responses: { 201: { description: "Created" } } },
      },
      "/products/featured": {
        get: { tags: ["Products"], summary: "List featured products for home page", responses: { 200: { description: "Featured products" } } },
      },
      "/products/{idOrSlug}": {
        get: { tags: ["Products"], summary: "Get full product details, images, variants, and stock", responses: { 200: { description: "Product details" } } },
      },
      "/products/{idOrSlug}/related": {
        get: { tags: ["Products"], summary: "Get related products in the same category", responses: { 200: { description: "Related products" } } },
      },
      "/products/{id}": {
        put: { tags: ["Products"], security: [{ BearerAuth: [] }], summary: "Replace product (Admin/Staff)", responses: { 200: { description: "Replaced" } } },
        patch: { tags: ["Products"], security: [{ BearerAuth: [] }], summary: "Update product fields (Admin/Staff)", responses: { 200: { description: "Updated" } } },
        delete: { tags: ["Products"], security: [{ BearerAuth: [] }], summary: "Delete or archive product (Admin/Staff)", responses: { 200: { description: "Removed/Archived" } } },
      },
      "/products/{id}/images": {
        post: { tags: ["Products"], security: [{ BearerAuth: [] }], summary: "Upload image file or attach URL (Admin/Staff)", responses: { 201: { description: "Image added" } } },
      },
      "/products/{idOrSlug}/reviews": {
        get: { tags: ["Reviews"], summary: "List product reviews with rating distribution", responses: { 200: { description: "Reviews & rating breakdown" } } },
      },
      "/products/{id}/reviews": {
        post: { tags: ["Reviews"], security: [{ BearerAuth: [] }], summary: "Add product review (verified purchase flagged)", responses: { 201: { description: "Review added" } } },
      },
      "/reviews/{reviewId}": {
        patch: { tags: ["Reviews"], security: [{ BearerAuth: [] }], summary: "Edit own review", responses: { 200: { description: "Updated" } } },
        delete: { tags: ["Reviews"], security: [{ BearerAuth: [] }], summary: "Delete own review", responses: { 200: { description: "Deleted" } } },
      },
      "/wishlist": {
        get: { tags: ["Wishlist"], security: [{ BearerAuth: [] }], summary: "Get customer wishlist", responses: { 200: { description: "Wishlist items" } } },
        post: { tags: ["Wishlist"], security: [{ BearerAuth: [] }], summary: "Add product to wishlist", responses: { 201: { description: "Added" } } },
      },
      "/wishlist/{productId}": {
        delete: { tags: ["Wishlist"], security: [{ BearerAuth: [] }], summary: "Remove product from wishlist", responses: { 200: { description: "Removed" } } },
      },
      "/cart": {
        get: { tags: ["Cart"], summary: "Retrieve active cart with server-calculated totals", responses: { 200: { description: "Cart" } } },
        delete: { tags: ["Cart"], summary: "Clear cart", responses: { 200: { description: "Cart cleared" } } },
      },
      "/cart/items": {
        post: { tags: ["Cart"], summary: "Add item to cart", responses: { 201: { description: "Added" } } },
      },
      "/cart/items/{itemId}": {
        patch: { tags: ["Cart"], summary: "Update cart item quantity", responses: { 200: { description: "Updated" } } },
        delete: { tags: ["Cart"], summary: "Remove cart item", responses: { 200: { description: "Removed" } } },
      },
      "/cart/apply-coupon": {
        post: { tags: ["Cart"], summary: "Apply coupon code to cart", responses: { 200: { description: "Applied" } } },
      },
      "/cart/merge": {
        post: { tags: ["Cart"], security: [{ BearerAuth: [] }], summary: "Merge guest cart into authenticated user cart", responses: { 200: { description: "Merged" } } },
      },
      "/coupons/validate": {
        post: { tags: ["Coupons"], summary: "Validate coupon code and compute discount", responses: { 200: { description: "Coupon valid" } } },
      },
      "/shipping/calculate": {
        post: { tags: ["Shipping"], summary: "Calculate shipping charges and ETA", responses: { 200: { description: "Shipping quote" } } },
      },
      "/checkout": {
        post: { tags: ["Checkout & Orders"], summary: "Run transactional checkout, reserve stock, create order & payment session", responses: { 201: { description: "Order created" } } },
      },
      "/orders": {
        get: { tags: ["Checkout & Orders"], security: [{ BearerAuth: [] }], summary: "List customer orders", responses: { 200: { description: "Order history" } } },
      },
      "/orders/{id}": {
        get: { tags: ["Checkout & Orders"], security: [{ BearerAuth: [] }], summary: "Get order details", responses: { 200: { description: "Order details" } } },
      },
      "/orders/{id}/tracking": {
        get: { tags: ["Checkout & Orders"], security: [{ BearerAuth: [] }], summary: "Get shipment tracking info", responses: { 200: { description: "Tracking info" } } },
      },
      "/orders/{id}/invoice": {
        get: { tags: ["Checkout & Orders"], security: [{ BearerAuth: [] }], summary: "Get structured tax invoice", responses: { 200: { description: "Invoice" } } },
      },
      "/orders/{id}/cancel": {
        post: { tags: ["Checkout & Orders"], security: [{ BearerAuth: [] }], summary: "Cancel order and release/restock inventory", responses: { 200: { description: "Cancelled" } } },
      },
      "/payments/create-order": {
        post: { tags: ["Payments"], summary: "Create or retry Razorpay payment order", responses: { 201: { description: "Payment order created" } } },
      },
      "/payments/verify": {
        post: { tags: ["Payments"], summary: "Verify Razorpay HMAC signature and confirm order", responses: { 200: { description: "Payment verified" } } },
      },
      "/payments/fail": {
        post: { tags: ["Payments"], summary: "Record failed payment attempt", responses: { 200: { description: "Failure recorded" } } },
      },
      "/payments/webhook": {
        post: { tags: ["Payments"], summary: "Razorpay webhook endpoint with raw-body signature & idempotency checks", responses: { 200: { description: "Webhook processed" } } },
      },
      "/admin/dashboard": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Admin KPIs and top products", responses: { 200: { description: "Dashboard metrics" } } } },
      "/admin/inventory": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "List inventory across products & variants", responses: { 200: { description: "Inventory" } } } },
      "/admin/inventory/low-stock": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "List low-stock inventory alerts", responses: { 200: { description: "Low stock items" } } } },
      "/admin/inventory/{inventoryId}": { patch: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Adjust stock levels", responses: { 200: { description: "Adjusted" } } } },
      "/admin/orders": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "List all orders", responses: { 200: { description: "Orders" } } } },
      "/admin/orders/{id}/status": { patch: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Update order fulfillment status", responses: { 200: { description: "Updated" } } } },
      "/admin/orders/{id}/shipment": { patch: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Update shipment carrier, tracking, and delivery status", responses: { 200: { description: "Updated" } } } },
      "/admin/customers": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "List customers", responses: { 200: { description: "Customers" } } } },
      "/admin/coupons": {
        get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "List coupons", responses: { 200: { description: "Coupons" } } },
        post: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Create coupon", responses: { 201: { description: "Created" } } },
      },
      "/admin/payments/{paymentId}/refund": {
        post: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Process payment refund (Admin only)", responses: { 201: { description: "Refunded" } } },
      },
      "/admin/reports/sales": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Sales analytics report", responses: { 200: { description: "Sales report" } } } },
      "/admin/reports/revenue": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Revenue & refund net report", responses: { 200: { description: "Revenue report" } } } },
      "/admin/audit-logs": { get: { tags: ["Admin"], security: [{ BearerAuth: [] }], summary: "Audit trail (Admin only)", responses: { 200: { description: "Audit logs" } } } },
    },
  };
}
