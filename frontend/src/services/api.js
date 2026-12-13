// Browser sessions use HttpOnly cookies and the matching CSRF header.

function normalizeApiBaseUrl(raw) {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (cleaned.endsWith('/api/v1') || cleaned === '/api/v1') return cleaned;
  return `${cleaned}/api/v1`;
}

const isLocalHost =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname);

const envApiUrl =
  typeof import.meta !== 'undefined'
    ? import.meta.env?.VITE_API_BASE_URL || import.meta.env?.api_data_base_url
    : '';

const API_BASE_URL =
  normalizeApiBaseUrl(envApiUrl) ||
  (isLocalHost ? 'http://localhost:3000/api/v1' : '/api/v1');

const isCrossOriginDeployedApi = (() => {
  if (typeof window === 'undefined' || !API_BASE_URL.startsWith('http')) return false;
  try {
    const apiUrl = new URL(API_BASE_URL);
    const bothLocal =
      ['localhost', '127.0.0.1'].includes(apiUrl.hostname) &&
      ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return !bothLocal && apiUrl.origin !== window.location.origin;
  } catch {
    return false;
  }
})();

const GUEST_CART_STORAGE_KEY = 'shopsphere_guest_cart_token';
const SESSION = 'shopsphere_session';
const CSRF_STORAGE_KEY = 'shopsphere_csrf_token';
const BEARER_STORAGE_KEY = 'shopsphere_bearer_token';
if (
  !localStorage.getItem(SESSION) &&
  (localStorage.getItem('shopsphere_access_token') || readCookie('csrf_token'))
)
  localStorage.setItem(SESSION, 'active');
localStorage.removeItem('shopsphere_access_token');
export function endSession() {
  localStorage.removeItem(SESSION);
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(CSRF_STORAGE_KEY);
    sessionStorage.removeItem(BEARER_STORAGE_KEY);
  }
  window.dispatchEvent(new Event('session-ended'));
}
function persistAuthTokens(data) {
  if (typeof sessionStorage === 'undefined' || !data) return;
  if (data.csrfToken) sessionStorage.setItem(CSRF_STORAGE_KEY, data.csrfToken);
  if (isCrossOriginDeployedApi && data.accessToken) {
    sessionStorage.setItem(BEARER_STORAGE_KEY, data.accessToken);
  }
}
async function signIn(path, body) {
  const result = await apiRequest(path, { method: 'POST', body });
  persistAuthTokens(result?.data);
  localStorage.setItem(SESSION, String(Date.now()));
  localStorage.removeItem(GUEST_CART_STORAGE_KEY);
  return result;
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise = null;

async function refreshSession() {
  if (!refreshPromise) {
    const csrfToken =
      readCookie('csrf_token') ||
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CSRF_STORAGE_KEY) : null);
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({}),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok)
          throw new ApiError(json.message || 'Session expired', {
            status: res.status,
            code: json.code,
          });
        persistAuthTokens(json.data);
        return json.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(
  path,
  { method = 'GET', body, headers = {}, retryOn401 = true } = {},
) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const guestCartToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem(GUEST_CART_STORAGE_KEY) : null;
  const csrfToken =
    readCookie('csrf_token') ||
    (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CSRF_STORAGE_KEY) : null);
  const bearerToken =
    isCrossOriginDeployedApi && typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(BEARER_STORAGE_KEY)
      : null;

  const finalHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(guestCartToken ? { 'X-Cart-Token': guestCartToken } : {}),
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    ...headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: finalHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (
    response.status === 401 &&
    retryOn401 &&
    localStorage.getItem(SESSION) &&
    !['/auth/login', '/auth/register', '/auth/logout'].includes(path)
  ) {
    try {
      await refreshSession();
      return apiRequest(path, { method, body, headers, retryOn401: false });
    } catch (error) {
      if ([401, 403].includes(error.status)) {
        await apiRequest('/auth/logout', { method: 'POST', body: {}, retryOn401: false }).catch(
          () => null,
        );
        endSession();
      }
      throw error;
    }
  }

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Invalid server response',
    code: 'INVALID_RESPONSE',
  }));

  if (!response.ok || !payload.success) {
    if (response.status === 401 && !retryOn401) endSession();
    throw new ApiError(payload.message || 'Request failed', {
      status: response.status,
      code: payload.code,
      details: payload.details,
    });
  }

  if (path === '/auth/change-password') persistAuthTokens(payload?.data);

  // The server also issues an HttpOnly guest cart cookie. Keep legacy tokens only until sign-in.

  return payload;
}

export const ecommerceApi = {
  auth: {
    register: (data) => signIn('/auth/register', data),
    login: (data) => signIn('/auth/login', data),
    logout: async () => {
      const result = await apiRequest('/auth/logout', { method: 'POST', body: {} });
      endSession();
      return result;
    },
    me: () => apiRequest('/auth/me'),
    updateMe: (data) => apiRequest('/auth/me', { method: 'PATCH', body: data }),
    deactivate: (password) =>
      apiRequest('/auth/deactivate', { method: 'POST', body: { password } }),
  },
  notifications: {
    list: (page = 1, limit = 20) =>
      apiRequest(`/users/me/notifications?page=${page}&limit=${limit}`),
    markRead: (id) => apiRequest(`/users/me/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () => apiRequest('/users/me/notifications/read-all', { method: 'PATCH' }),
    updatePreferences: (prefs) =>
      apiRequest('/users/me/notification-preferences', { method: 'PATCH', body: prefs }),
  },
  reviews: {
    update: (reviewId, data) =>
      apiRequest(`/reviews/${reviewId}`, { method: 'PATCH', body: data }),
    remove: (reviewId) => apiRequest(`/reviews/${reviewId}`, { method: 'DELETE' }),
  },
  products: {
    list: (params = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
      ).toString();
      return apiRequest(`/products${qs ? `?${qs}` : ''}`);
    },
    featured: () => apiRequest('/products/featured'),
    detail: (idOrSlug) => apiRequest(`/products/${encodeURIComponent(idOrSlug)}`),
    related: (idOrSlug) => apiRequest(`/products/${encodeURIComponent(idOrSlug)}/related`),
    reviews: (idOrSlug, page = 1) =>
      apiRequest(`/products/${encodeURIComponent(idOrSlug)}/reviews?page=${page}`),
    addReview: (productId, data) =>
      apiRequest(`/products/${productId}/reviews`, { method: 'POST', body: data }),
  },
  categories: {
    list: () => apiRequest('/categories'),
    detail: (idOrSlug) => apiRequest(`/categories/${encodeURIComponent(idOrSlug)}`),
  },
  cart: {
    get: () => apiRequest('/cart'),
    addItem: (data) => apiRequest('/cart/items', { method: 'POST', body: data }),
    updateItem: (itemId, quantity) =>
      apiRequest(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }),
    removeItem: (itemId) => apiRequest(`/cart/items/${itemId}`, { method: 'DELETE' }),
    clear: () => apiRequest('/cart', { method: 'DELETE' }),
    applyCoupon: (code) => apiRequest('/cart/apply-coupon', { method: 'POST', body: { code } }),
    removeCoupon: () => apiRequest('/cart/coupon', { method: 'DELETE' }),
    merge: () => apiRequest('/cart/merge', { method: 'POST', body: {} }),
  },
  checkout: {
    placeOrder: (data, idempotencyKey) =>
      apiRequest('/checkout', {
        method: 'POST',
        body: data,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      }),
    verifyPayment: (data) => apiRequest('/payments/verify', { method: 'POST', body: data }),
    failPayment: (data) => apiRequest('/payments/fail', { method: 'POST', body: data }),
  },
  orders: {
    list: (page = 1) => apiRequest(`/orders?page=${page}`),
    detail: (id) => apiRequest(`/orders/${id}`),
    tracking: (id) => apiRequest(`/orders/${id}/tracking`),
    invoice: (id) => apiRequest(`/orders/${id}/invoice`),
    cancel: (id, reason) =>
      apiRequest(`/orders/${id}/cancel`, { method: 'POST', body: { reason } }),
  },
  addresses: {
    list: () => apiRequest('/users/me/addresses'),
    create: (data) => apiRequest('/users/me/addresses', { method: 'POST', body: data }),
    update: (id, data) => apiRequest(`/users/me/addresses/${id}`, { method: 'PATCH', body: data }),
    setDefault: (id) => apiRequest(`/users/me/addresses/${id}/default`, { method: 'PATCH' }),
    remove: (id) => apiRequest(`/users/me/addresses/${id}`, { method: 'DELETE' }),
  },
  wishlist: {
    list: () => apiRequest('/wishlist'),
    add: (productId, variantId) =>
      apiRequest('/wishlist', { method: 'POST', body: { productId, variantId } }),
    remove: (productId) => apiRequest(`/wishlist/${productId}`, { method: 'DELETE' }),
  },
  admin: {
    dashboard: () => apiRequest('/admin/dashboard'),
    products: (qs = '') => apiRequest(`/admin/products${qs}`),
    createProduct: (data) => apiRequest('/products', { method: 'POST', body: data }),
    updateProduct: (id, data) => apiRequest(`/products/${id}`, { method: 'PATCH', body: data }),
    deleteProduct: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
    productDetail: (id) => apiRequest(`/products/${id}`),
    uploadProductImage: (id, body) =>
      apiRequest(`/products/${id}/images`, { method: 'POST', body }),
    deleteProductImage: (id, imageId) =>
      apiRequest(`/products/${id}/images/${imageId}`, { method: 'DELETE' }),
    categories: (qs = '') => apiRequest(`/admin/categories${qs}`),
    createCategory: (data) => apiRequest('/categories', { method: 'POST', body: data }),
    updateCategory: (id, data) => apiRequest(`/categories/${id}`, { method: 'PATCH', body: data }),
    deleteCategory: (id, qs = '') => apiRequest(`/categories/${id}${qs}`, { method: 'DELETE' }),
    inventory: (lowStockOnly = false) =>
      apiRequest(lowStockOnly ? '/admin/inventory/low-stock' : '/admin/inventory'),
    adjustInventory: (inventoryId, data) =>
      apiRequest(`/admin/inventory/${inventoryId}`, { method: 'PATCH', body: data }),
    orders: (qs = '') => apiRequest(`/admin/orders${qs}`),
    orderDetail: (id) => apiRequest(`/admin/orders/${id}`),
    updateOrderStatus: (id, status, reason) =>
      apiRequest(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status, reason } }),
    updateShipment: (id, data) =>
      apiRequest(`/admin/orders/${id}/shipment`, { method: 'PATCH', body: data }),
    customers: (qs = '') => apiRequest(`/admin/customers${qs}`),
    customerDetail: (id) => apiRequest(`/admin/customers/${id}`),
    updateCustomer: (id, data) =>
      apiRequest(`/admin/customers/${id}`, { method: 'PATCH', body: data }),
    coupons: (qs = '') => apiRequest(`/admin/coupons${qs}`),
    createCoupon: (data) => apiRequest('/admin/coupons', { method: 'POST', body: data }),
    updateCoupon: (id, data) => apiRequest(`/admin/coupons/${id}`, { method: 'PATCH', body: data }),
    deleteCoupon: (id) => apiRequest(`/admin/coupons/${id}`, { method: 'DELETE' }),
    reviews: (qs = '') => apiRequest(`/admin/reviews${qs}`),
    moderateReview: (id, status) =>
      apiRequest(`/admin/reviews/${id}/status`, { method: 'PATCH', body: { status } }),
    payments: (qs = '') => apiRequest(`/admin/payments${qs}`),
    refunds: (qs = '') => apiRequest(`/admin/refunds${qs}`),
    refundPayment: (paymentId, data) =>
      apiRequest(`/admin/payments/${paymentId}/refund`, { method: 'POST', body: data }),
    salesReport: (qs = '') => apiRequest(`/admin/reports/sales${qs}`),
    revenueReport: (qs = '') => apiRequest(`/admin/reports/revenue${qs}`),
    auditLogs: (qs = '') => apiRequest(`/admin/audit-logs${qs}`),
  },
};
