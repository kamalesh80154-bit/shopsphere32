import { query } from "../config/database.js";
import { toRupees } from "../utils/money.js";

export function mapCouponRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    minOrderPaise: Number(row.min_order_paise),
    minOrderAmount: toRupees(row.min_order_paise),
    maxDiscountPaise: row.max_discount_paise !== null ? Number(row.max_discount_paise) : null,
    maxDiscountAmount: row.max_discount_paise !== null ? toRupees(row.max_discount_paise) : null,
    usageLimit: row.usage_limit,
    perUserLimit: row.per_user_limit,
    usageCount: row.usage_count,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findCouponByCode(code, dbClient = null, { lock = false } = {}) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) ${lock ? "FOR UPDATE" : ""}`,
    [code]
  );
  return res.rows[0] || null;
}

export async function findCouponById(id, dbClient = null, { lock = false } = {}) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT * FROM coupons WHERE id = $1 ${lock ? "FOR UPDATE" : ""}`,
    [id]
  );
  return res.rows[0] || null;
}

export async function countCouponUsageForActor(
  couponId,
  { userId = null, guestEmail = null },
  dbClient = null
) {
  const executor = dbClient || { query };
  if (userId) {
    const res = await executor.query(
      "SELECT COUNT(*)::int AS cnt FROM coupon_usages WHERE coupon_id = $1 AND user_id = $2",
      [couponId, userId]
    );
    return res.rows[0].cnt;
  }
  if (guestEmail) {
    const res = await executor.query(
      "SELECT COUNT(*)::int AS cnt FROM coupon_usages WHERE coupon_id = $1 AND LOWER(guest_email) = LOWER($2)",
      [couponId, guestEmail]
    );
    return res.rows[0].cnt;
  }
  return 0;
}

export async function listCoupons({ page = 1, limit = 20, activeOnly = null, search = null } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (activeOnly === true) {
    conditions.push("is_active = TRUE");
  } else if (activeOnly === false) {
    conditions.push("is_active = FALSE");
  }
  if (search) {
    conditions.push(`(code ILIKE $${idx} OR description ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT * FROM coupons ${whereClause} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM coupons ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows.map(mapCouponRow),
    total: countRes.rows[0].total,
  };
}

export async function createCoupon(input) {
  const res = await query(
    `INSERT INTO coupons
      (code, description, discount_type, discount_value, min_order_paise, max_discount_paise, usage_limit, per_user_limit, starts_at, expires_at, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, NOW()), $10, $11)
     RETURNING *`,
    [
      input.code,
      input.description ?? null,
      input.discountType,
      input.discountValue,
      input.minOrderPaise ?? 0,
      input.maxDiscountPaise ?? null,
      input.usageLimit ?? null,
      input.perUserLimit ?? 1,
      input.startsAt ?? null,
      input.expiresAt ?? null,
      input.isActive ?? true,
    ]
  );
  return mapCouponRow(res.rows[0]);
}

export async function updateCoupon(id, input) {
  const fieldMap = {
    description: "description",
    discountType: "discount_type",
    discountValue: "discount_value",
    minOrderPaise: "min_order_paise",
    maxDiscountPaise: "max_discount_paise",
    usageLimit: "usage_limit",
    perUserLimit: "per_user_limit",
    startsAt: "starts_at",
    expiresAt: "expires_at",
    isActive: "is_active",
  };
  const sets = [];
  const params = [id];
  let idx = 2;
  for (const [k, col] of Object.entries(fieldMap)) {
    if (input[k] !== undefined) {
      sets.push(`${col} = $${idx++}`);
      params.push(input[k]);
    }
  }
  const res = await query(
    `UPDATE coupons SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
    params
  );
  return mapCouponRow(res.rows[0]);
}

export async function deleteCoupon(id) {
  const res = await query("DELETE FROM coupons WHERE id = $1 RETURNING id", [id]);
  return res.rowCount > 0;
}

export async function recordCouponUsage(
  client,
  { couponId, userId = null, guestEmail = null, orderId, discountPaise }
) {
  await client.query(
    "UPDATE coupons SET usage_count = usage_count + 1 WHERE id = $1",
    [couponId]
  );
  await client.query(
    `INSERT INTO coupon_usages (coupon_id, user_id, guest_email, order_id, discount_paise)
     VALUES ($1, $2, $3, $4, $5)`,
    [couponId, userId, guestEmail, orderId, discountPaise]
  );
}

export async function releaseCouponUsageForOrder(client, orderId) {
  const deleted = await client.query(
    "DELETE FROM coupon_usages WHERE order_id = $1 RETURNING coupon_id",
    [orderId]
  );
  if (deleted.rowCount > 0) {
    await client.query(
      "UPDATE coupons SET usage_count = GREATEST(0, usage_count - 1) WHERE id = $1",
      [deleted.rows[0].coupon_id]
    );
  }
}
