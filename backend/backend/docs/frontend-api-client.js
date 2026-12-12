/**
 * Drop-in Frontend API Client for React / Vite (http://localhost:5173)
 * Copy into your frontend `src/services/apiClient.js` and configure:
 *   VITE_API_BASE_URL=http://localhost:3000/api/v1
 */

const API_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "http://localhost:3000/api/v1";

const GUEST_CART_STORAGE_KEY = "shopsphere_guest_cart_token";
const ACCESS_TOKEN_STORAGE_KEY = "shopsphere_access_token";

function readCookie(name) {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise = null;

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(readCookie("csrf_token") ? { "X-CSRF-Token": readCookie("csrf_token") } : {}),
      },
      body: JSON.stringify({}),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new ApiError(json.message || "Session expired", { status: res.status, code: json.code });
        if (json.data?.accessToken && typeof localStorage !== "undefined") {
          localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, json.data.accessToken);
        }
        return json.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, { method = "GET", body, headers = {}, retryOn401 = true } = {}) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const accessToken =
    typeof localStorage !== "undefined" ? localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY) : null;
  const guestCartToken =
    typeof localStorage !== "undefined" ? localStorage.getItem(GUEST_CART_STORAGE_KEY) : null;
  const csrfToken = readCookie("csrf_token");

  const finalHeaders = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(guestCartToken ? { "X-Cart-Token": guestCartToken } : {}),
    ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    ...headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: finalHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (response.status === 401 && retryOn401 && !path.startsWith("/auth/")) {
    try {
      await refreshSession();
      return apiRequest(path, { method, body, headers, retryOn401: false });
    } catch {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
      }
    }
  }

  const payload = await response.json().catch(() => ({
    success: false,
    message: "Invalid server response",
    code: "INVALID_RESPONSE",
  }));

  if (!response.ok || !payload.success) {
    throw new ApiError(payload.message || "Request failed", {
      status: response.status,
      code: payload.code,
      details: payload.details,
    });
  }

  if (payload.data?.guestCartToken && typeof localStorage !== "undefined") {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, payload.data.guestCartToken);
  }

  return payload;
}

export const ecommerceApi = {
  auth: {
    register: (data) => apiRequest("/auth/register", { method: "POST", body: data }),
    login: async (data) => {
      const res = await apiRequest("/auth/login", { method: "POST", body: data });
      if (res.data?.accessToken && typeof localStorage !== "undefined") {
        localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, res.data.accessToken);
        localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      }
      return res;
    },
    logout: async () => {
      const res = await apiRequest("/auth/logout", { method: "POST", body: {} });
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
      }
      return res;
    },
    me: () => apiRequest("/auth/me"),
    updateMe: (data) => apiRequest("/auth/me", { method: "PATCH", body: data }),
  },
  products: {
    list: (params = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
      ).toString();
      return apiRequest(`/products${qs ? `?${qs}` : ""}`);
    },
    featured: () => apiRequest("/products/featured"),
    detail: (idOrSlug) => apiRequest(`/products/${encodeURIComponent(idOrSlug)}`),
    related: (idOrSlug) => apiRequest(`/products/${encodeURIComponent(idOrSlug)}/related`),
    reviews: (idOrSlug, page = 1) => apiRequest(`/products/${encodeURIComponent(idOrSlug)}/reviews?page=${page}`),
    addReview: (productId, data) => apiRequest(`/products/${productId}/reviews`, { method: "POST", body: data }),
  },
  categories: {
    list: () => apiRequest("/categories"),
    detail: (idOrSlug) => apiRequest(`/categories/${encodeURIComponent(idOrSlug)}`),
  },
  cart: {
    get: () => apiRequest("/cart"),
    addItem: (data) => apiRequest("/cart/items", { method: "POST", body: data }),
    updateItem: (itemId, quantity) => apiRequest(`/cart/items/${itemId}`, { method: "PATCH", body: { quantity } }),
    removeItem: (itemId) => apiRequest(`/cart/items/${itemId}`, { method: "DELETE" }),
    clear: () => apiRequest("/cart", { method: "DELETE" }),
    applyCoupon: (code) => apiRequest("/cart/apply-coupon", { method: "POST", body: { code } }),
    removeCoupon: () => apiRequest("/cart/coupon", { method: "DELETE" }),
    merge: () => apiRequest("/cart/merge", { method: "POST", body: {} }),
  },
  checkout: {
    placeOrder: (data, idempotencyKey) =>
      apiRequest("/checkout", {
        method: "POST",
        body: data,
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      }),
    verifyPayment: (data) => apiRequest("/payments/verify", { method: "POST", body: data }),
    failPayment: (data) => apiRequest("/payments/fail", { method: "POST", body: data }),
  },
  orders: {
    list: (page = 1) => apiRequest(`/orders?page=${page}`),
    detail: (id) => apiRequest(`/orders/${id}`),
    tracking: (id) => apiRequest(`/orders/${id}/tracking`),
    invoice: (id) => apiRequest(`/orders/${id}/invoice`),
    cancel: (id, reason) => apiRequest(`/orders/${id}/cancel`, { method: "POST", body: { reason } }),
  },
  addresses: {
    list: () => apiRequest("/users/me/addresses"),
    create: (data) => apiRequest("/users/me/addresses", { method: "POST", body: data }),
    update: (id, data) => apiRequest(`/users/me/addresses/${id}`, { method: "PATCH", body: data }),
    setDefault: (id) => apiRequest(`/users/me/addresses/${id}/default`, { method: "PATCH" }),
    remove: (id) => apiRequest(`/users/me/addresses/${id}`, { method: "DELETE" }),
  },
  wishlist: {
    list: () => apiRequest("/wishlist"),
    add: (productId, variantId) => apiRequest("/wishlist", { method: "POST", body: { productId, variantId } }),
    remove: (productId) => apiRequest(`/wishlist/${productId}`, { method: "DELETE" }),
  },
  admin: {
    dashboard: () => apiRequest("/admin/dashboard"),
    products: (qs = "") => apiRequest(`/admin/products${qs}`),
    createProduct: (data) => apiRequest("/products", { method: "POST", body: data }),
    updateProduct: (id, data) => apiRequest(`/products/${id}`, { method: "PATCH", body: data }),
    inventory: (lowStockOnly = false) =>
      apiRequest(lowStockOnly ? "/admin/inventory/low-stock" : "/admin/inventory"),
    adjustInventory: (inventoryId, data) =>
      apiRequest(`/admin/inventory/${inventoryId}`, { method: "PATCH", body: data }),
    orders: (qs = "") => apiRequest(`/admin/orders${qs}`),
    updateOrderStatus: (id, status, reason) =>
      apiRequest(`/admin/orders/${id}/status`, { method: "PATCH", body: { status, reason } }),
    updateShipment: (id, data) =>
      apiRequest(`/admin/orders/${id}/shipment`, { method: "PATCH", body: data }),
    refundPayment: (paymentId, data) =>
      apiRequest(`/admin/payments/${paymentId}/refund`, { method: "POST", body: data }),
    salesReport: () => apiRequest("/admin/reports/sales"),
    revenueReport: () => apiRequest("/admin/reports/revenue"),
  },
};
