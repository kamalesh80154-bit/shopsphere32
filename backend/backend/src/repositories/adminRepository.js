import { query, withTransaction } from "../config/database.js";
import { toRupees } from "../utils/money.js";
import { mapOrderSummary } from "./orderRepository.js";

export async function getDashboardStats() {
  const [kpiRes, statusRes, topProductsRes, recentOrdersRes] = await Promise.all([
    query(`
      SELECT
        COALESCE(SUM(total_paise) FILTER (WHERE payment_status = 'paid'), 0)::bigint AS paid_revenue_paise,
        COUNT(*)::int AS total_orders,
        COUNT(*) FILTER (WHERE status IN ('pending_payment', 'confirmed', 'processing'))::int AS open_orders,
        (SELECT COUNT(*)::int FROM users WHERE role = 'customer' AND is_active = TRUE) AS active_customers,
        (SELECT COUNT(*)::int FROM products WHERE status = 'active' AND is_active = TRUE) AS active_products,
        (SELECT COUNT(*)::int FROM inventory WHERE (quantity_on_hand - quantity_reserved) <= low_stock_threshold) AS low_stock_items
      FROM orders
    `),
    query(`SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status`),
    query(`
      SELECT
        oi.product_id,
        oi.product_name_snapshot AS product_name,
        SUM(oi.quantity)::int AS units_sold,
        SUM(oi.line_total_paise)::bigint AS gross_revenue_paise
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('cancelled', 'refunded')
      GROUP BY oi.product_id, oi.product_name_snapshot
      ORDER BY units_sold DESC
      LIMIT 5
    `),
    query(`
      SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
      LIMIT 10
    `),
  ]);

  const kpi = kpiRes.rows[0];
  return {
    kpis: {
      paidRevenuePaise: Number(kpi.paid_revenue_paise),
      paidRevenue: toRupees(kpi.paid_revenue_paise),
      totalOrders: kpi.total_orders,
      openOrders: kpi.open_orders,
      activeCustomers: kpi.active_customers,
      activeProducts: kpi.active_products,
      lowStockItems: kpi.low_stock_items,
    },
    ordersByStatus: statusRes.rows,
    topProducts: topProductsRes.rows.map((p) => ({
      productId: p.product_id,
      productName: p.product_name,
      unitsSold: p.units_sold,
      grossRevenuePaise: Number(p.gross_revenue_paise),
      grossRevenue: toRupees(p.gross_revenue_paise),
    })),
    recentOrders: recentOrdersRes.rows.map((o) => ({
      ...mapOrderSummary(o),
      customerName: o.customer_name || o.shipping_address_snapshot?.recipientName || "Guest",
      customerEmail: o.customer_email || o.guest_email,
    })),
  };
}

export async function listOrdersAdmin({ page = 1, limit = 20, status = null, search = null }) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (status) {
    conditions.push(`o.status = $${idx++}`);
    params.push(status);
  }
  if (search) {
    conditions.push(
      `(o.order_number ILIKE $${idx} OR u.email ILIKE $${idx} OR u.full_name ILIKE $${idx} OR o.guest_email ILIKE $${idx})`
    );
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email,
              s.status AS shipment_status, s.tracking_number
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN shipments s ON s.order_id = o.id
       ${whereClause}
       ORDER BY o.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(
      `SELECT COUNT(*)::int AS total FROM orders o LEFT JOIN users u ON u.id = o.user_id ${whereClause}`,
      params
    ),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      ...mapOrderSummary(r),
      customerName: r.customer_name || r.shipping_address_snapshot?.recipientName || "Guest",
      customerEmail: r.customer_email || r.guest_email,
      shipmentStatus: r.shipment_status,
      trackingNumber: r.tracking_number,
    })),
    total: countRes.rows[0].total,
  };
}

export async function listCustomersAdmin({ page = 1, limit = 20, search = null }) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (search) {
    conditions.push(`(u.full_name ILIKE $${idx} OR u.email ILIKE $${idx} OR u.phone ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.is_email_verified,
              u.last_login_at, u.created_at,
              COUNT(o.id)::int AS order_count,
              COALESCE(SUM(o.total_paise) FILTER (WHERE o.payment_status = 'paid'), 0)::bigint AS lifetime_spend_paise
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       ${whereClause}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM users u ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      isActive: r.is_active,
      isEmailVerified: r.is_email_verified,
      orderCount: r.order_count,
      lifetimeSpendPaise: Number(r.lifetime_spend_paise),
      lifetimeSpend: toRupees(r.lifetime_spend_paise),
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
    })),
    total: countRes.rows[0].total,
  };
}

export async function getCustomerDetailAdmin(id) {
  const userRes = await query(
    `SELECT id, full_name, email, phone, role, is_active, is_email_verified,
            last_login_at, deactivated_at, created_at, updated_at
     FROM users WHERE id = $1`,
    [id]
  );
  if (userRes.rowCount === 0) return null;
  const u = userRes.rows[0];

  const [addressesRes, ordersRes] = await Promise.all([
    query("SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC", [id]),
    query("SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", [id]),
  ]);

  return {
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: u.is_active,
    isEmailVerified: u.is_email_verified,
    lastLoginAt: u.last_login_at,
    deactivatedAt: u.deactivated_at,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
    addresses: addressesRes.rows,
    recentOrders: ordersRes.rows.map(mapOrderSummary),
  };
}

export async function updateCustomerAdmin(id, { isActive, role }) {
  return withTransaction(async (client) => {
    const sets = [];
    const params = [id];
    let idx = 2;
    if (isActive !== undefined) {
      sets.push(`is_active = $${idx++}`);
      params.push(isActive);
      sets.push(isActive ? "deactivated_at = NULL" : "deactivated_at = COALESCE(deactivated_at, NOW())");
    }
    if (role !== undefined) {
      sets.push(`role = $${idx++}`);
      params.push(role);
    }
    const res = await client.query(
      `UPDATE users SET ${sets.join(", ")}
       WHERE id = $1
       RETURNING id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at`,
      params
    );
    if (res.rowCount === 0) return null;
    if (isActive === false) {
      await client.query(
        "UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1",
        [id]
      );
    }
    return res.rows[0];
  });
}

export async function listReviewsAdmin({ page = 1, limit = 20, status = null }) {
  const conditions = [];
  const params = [];
  let idx = 1;
  if (status) {
    conditions.push(`r.status = $${idx++}`);
    params.push(status);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT r.*, u.full_name AS author_name, u.email AS author_email, p.name AS product_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN products p ON p.id = r.product_id
       ${whereClause}
       ORDER BY r.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM reviews r ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows,
    total: countRes.rows[0].total,
  };
}

export async function listPaymentsAdmin({ page = 1, limit = 20, status = null }) {
  const conditions = [];
  const params = [];
  let idx = 1;
  if (status) {
    conditions.push(`p.status = $${idx++}`);
    params.push(status);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT p.*, o.order_number
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM payments p ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows.map((p) => ({
      id: p.id,
      orderId: p.order_id,
      orderNumber: p.order_number,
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
    total: countRes.rows[0].total,
  };
}

export async function listRefundsAdmin({ page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT r.*, o.order_number, u.email AS initiated_by_email
       FROM refunds r
       JOIN orders o ON o.id = r.order_id
       LEFT JOIN users u ON u.id = r.initiated_by
       ORDER BY r.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    ),
    query("SELECT COUNT(*)::int AS total FROM refunds"),
  ]);

  return {
    items: rowsRes.rows.map((rf) => ({
      id: rf.id,
      paymentId: rf.payment_id,
      orderId: rf.order_id,
      orderNumber: rf.order_number,
      providerRefundId: rf.provider_refund_id,
      amountPaise: Number(rf.amount_paise),
      amount: toRupees(rf.amount_paise),
      reason: rf.reason,
      status: rf.status,
      initiatedByEmail: rf.initiated_by_email,
      createdAt: rf.created_at,
    })),
    total: countRes.rows[0].total,
  };
}

export async function getSalesReport({ from = null, to = null, groupBy = "day" }) {
  const bucket = groupBy === "month" ? "month" : "day";
  const conditions = ["o.status NOT IN ('cancelled', 'refunded')"];
  const params = [];
  let idx = 1;

  if (from) {
    conditions.push(`o.created_at >= $${idx++}`);
    params.push(from);
  }
  if (to) {
    conditions.push(`o.created_at <= $${idx++}`);
    params.push(to);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [seriesRes, categoryRes] = await Promise.all([
    query(
      `SELECT
         DATE_TRUNC('${bucket}', o.created_at) AS period,
         COUNT(o.id)::int AS order_count,
         COALESCE(SUM(o.total_paise), 0)::bigint AS gross_sales_paise,
         COALESCE(SUM(o.discount_paise), 0)::bigint AS total_discount_paise
       FROM orders o
       ${whereClause}
       GROUP BY period
       ORDER BY period ASC`,
      params
    ),
    query(
      `SELECT
         c.id AS category_id,
         c.name AS category_name,
         SUM(oi.quantity)::int AS units_sold,
         SUM(oi.line_total_paise)::bigint AS revenue_paise
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       ${whereClause}
       GROUP BY c.id, c.name
       ORDER BY revenue_paise DESC`,
      params
    ),
  ]);

  return {
    timeline: seriesRes.rows.map((r) => ({
      period: r.period,
      orderCount: r.order_count,
      grossSalesPaise: Number(r.gross_sales_paise),
      grossSales: toRupees(r.gross_sales_paise),
      totalDiscountPaise: Number(r.total_discount_paise),
    })),
    byCategory: categoryRes.rows.map((c) => ({
      categoryId: c.category_id,
      categoryName: c.category_name || "Uncategorized",
      unitsSold: c.units_sold,
      revenuePaise: Number(c.revenue_paise),
      revenue: toRupees(c.revenue_paise),
    })),
  };
}

export async function getRevenueReport({ from = null, to = null, groupBy = "day" }) {
  const bucket = groupBy === "month" ? "month" : "day";
  const conditions = [];
  const params = [];
  let idx = 1;

  if (from) {
    conditions.push(`created_at >= $${idx++}`);
    params.push(from);
  }
  if (to) {
    conditions.push(`created_at <= $${idx++}`);
    params.push(to);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [paymentsRes, refundsRes] = await Promise.all([
    query(
      `SELECT
         DATE_TRUNC('${bucket}', created_at) AS period,
         COALESCE(SUM(amount_paise) FILTER (WHERE status IN ('captured', 'partially_refunded', 'refunded')), 0)::bigint AS captured_paise,
         COUNT(*) FILTER (WHERE status IN ('captured', 'partially_refunded', 'refunded'))::int AS successful_payments,
         COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_payments
       FROM payments
       ${whereClause}
       GROUP BY period
       ORDER BY period ASC`,
      params
    ),
    query(
      `SELECT
         COALESCE(SUM(amount_paise) FILTER (WHERE status = 'processed'), 0)::bigint AS refunded_paise
       FROM refunds
       ${whereClause}`,
      params
    ),
  ]);

  const grossCapturedPaise = paymentsRes.rows.reduce(
    (sum, r) => sum + Number(r.captured_paise),
    0
  );
  const totalRefundedPaise = Number(refundsRes.rows[0].refunded_paise);
  const netRevenuePaise = Math.max(0, grossCapturedPaise - totalRefundedPaise);

  return {
    summary: {
      grossCapturedPaise,
      grossCaptured: toRupees(grossCapturedPaise),
      totalRefundedPaise,
      totalRefunded: toRupees(totalRefundedPaise),
      netRevenuePaise,
      netRevenue: toRupees(netRevenuePaise),
    },
    timeline: paymentsRes.rows.map((r) => ({
      period: r.period,
      capturedPaise: Number(r.captured_paise),
      captured: toRupees(r.captured_paise),
      successfulPayments: r.successful_payments,
      failedPayments: r.failed_payments,
    })),
  };
}

export async function listAuditLogs({ page = 1, limit = 30, search = null }) {
  const conditions = [];
  const params = [];
  let idx = 1;
  if (search) {
    conditions.push(`(al.action ILIKE $${idx} OR al.entity_type ILIKE $${idx} OR u.email ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT al.*, u.email AS actor_email, u.full_name AS actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ${whereClause}
       ORDER BY al.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(
      `SELECT COUNT(*)::int AS total FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id ${whereClause}`,
      params
    ),
  ]);

  return {
    items: rowsRes.rows,
    total: countRes.rows[0].total,
  };
}
