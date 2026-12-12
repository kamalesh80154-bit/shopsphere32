import { query } from "../config/database.js";
import { toRupees } from "../utils/money.js";

export function mapOrderSummary(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    guestEmail: row.guest_email,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    currency: row.currency,
    subtotalPaise: Number(row.subtotal_paise),
    subtotal: toRupees(row.subtotal_paise),
    discountPaise: Number(row.discount_paise),
    discount: toRupees(row.discount_paise),
    shippingPaise: Number(row.shipping_paise),
    shipping: toRupees(row.shipping_paise),
    taxPaise: Number(row.tax_paise),
    tax: toRupees(row.tax_paise),
    totalPaise: Number(row.total_paise),
    total: toRupees(row.total_paise),
    couponCode: row.coupon_code_snapshot,
    shippingAddress: row.shipping_address_snapshot,
    notes: row.notes,
    reservationExpiresAt: row.reservation_expires_at,
    cancelledAt: row.cancelled_at,
    cancellationReason: row.cancellation_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findOrderByIdempotencyKey(actorKey, idempotencyKey, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT * FROM orders
     WHERE COALESCE(user_id::text, LOWER(guest_email)) = $1
       AND idempotency_key = $2
     LIMIT 1`,
    [actorKey, idempotencyKey]
  );
  return res.rows[0] || null;
}

export async function findOrderById(orderId, dbClient = null, { lock = false } = {}) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT * FROM orders WHERE id = $1 ${lock ? "FOR UPDATE" : ""}`,
    [orderId]
  );
  return res.rows[0] || null;
}

export async function getOrderItems(orderId, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    "SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at ASC",
    [orderId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    productId: r.product_id,
    variantId: r.variant_id,
    productName: r.product_name_snapshot,
    variantTitle: r.variant_title_snapshot,
    sku: r.sku_snapshot,
    imageUrl: r.image_url_snapshot,
    unitPricePaise: Number(r.unit_price_paise),
    unitPrice: toRupees(r.unit_price_paise),
    taxRateBps: r.tax_rate_bps,
    taxPaise: Number(r.tax_paise),
    quantity: r.quantity,
    lineTotalPaise: Number(r.line_total_paise),
    lineTotal: toRupees(r.line_total_paise),
  }));
}

export async function getOrderDetail(orderId, dbClient = null) {
  const executor = dbClient || { query };
  const orderRow = await findOrderById(orderId, executor);
  if (!orderRow) return null;

  const [items, paymentsRes, shipmentRes, refundsRes] = await Promise.all([
    getOrderItems(orderId, executor),
    executor.query(
      "SELECT id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status, failure_reason, verified_at, created_at FROM payments WHERE order_id = $1 ORDER BY created_at DESC",
      [orderId]
    ),
    executor.query("SELECT * FROM shipments WHERE order_id = $1 LIMIT 1", [orderId]),
    executor.query(
      "SELECT id, payment_id, provider_refund_id, amount_paise, reason, status, created_at FROM refunds WHERE order_id = $1 ORDER BY created_at DESC",
      [orderId]
    ),
  ]);

  const ship = shipmentRes.rows[0] || null;
  return {
    ...mapOrderSummary(orderRow),
    items,
    payments: paymentsRes.rows.map((p) => ({
      id: p.id,
      provider: p.provider,
      providerOrderId: p.provider_order_id,
      providerPaymentId: p.provider_payment_id,
      amountPaise: Number(p.amount_paise),
      amount: toRupees(p.amount_paise),
      currency: p.currency,
      status: p.status,
      failureReason: p.failure_reason,
      verifiedAt: p.verified_at,
      createdAt: p.created_at,
    })),
    refunds: refundsRes.rows.map((rf) => ({
      id: rf.id,
      paymentId: rf.payment_id,
      providerRefundId: rf.provider_refund_id,
      amountPaise: Number(rf.amount_paise),
      amount: toRupees(rf.amount_paise),
      reason: rf.reason,
      status: rf.status,
      createdAt: rf.created_at,
    })),
    shipment: ship
      ? {
          id: ship.id,
          carrier: ship.carrier,
          trackingNumber: ship.tracking_number,
          trackingUrl: ship.tracking_url,
          shippingMethod: ship.shipping_method,
          shippingCostPaise: Number(ship.shipping_cost_paise),
          status: ship.status,
          estimatedDeliveryAt: ship.estimated_delivery_at,
          shippedAt: ship.shipped_at,
          deliveredAt: ship.delivered_at,
          notes: ship.notes,
        }
      : null,
  };
}

export async function listOrdersForUser(userId, { page = 1, limit = 10, status = null } = {}) {
  const conditions = ["user_id = $1"];
  const params = [userId];
  let idx = 2;

  if (status) {
    conditions.push(`status = $${idx++}`);
    params.push(status);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT o.*,
              (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count
       FROM orders o
       ${whereClause}
       ORDER BY o.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM orders ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      ...mapOrderSummary(r),
      itemCount: r.item_count,
    })),
    total: countRes.rows[0].total,
  };
}
