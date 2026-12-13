import { query } from "../config/database.js";
import { AppError } from "../utils/AppError.js";

export async function lockInventoryRow(client, productId, variantId = null) {
  const res = variantId
    ? await client.query(
        `SELECT i.*, p.name AS product_name, pv.title AS variant_title
         FROM inventory i
         JOIN products p ON p.id = i.product_id
         LEFT JOIN product_variants pv ON pv.id = i.variant_id
         WHERE i.product_id = $1 AND i.variant_id = $2
         FOR UPDATE OF i`,
        [productId, variantId]
      )
    : await client.query(
        `SELECT i.*, p.name AS product_name, NULL::text AS variant_title
         FROM inventory i
         JOIN products p ON p.id = i.product_id
         WHERE i.product_id = $1 AND i.variant_id IS NULL
         FOR UPDATE OF i`,
        [productId]
      );

  return res.rows[0] || null;
}

export async function reserveInventoryForOrder(client, items, orderId, actorUserId = null) {
  // Sort deterministically by product/variant to avoid lock-order deadlocks under concurrent checkouts
  const sorted = [...items].sort((a, b) =>
    `${a.productId}:${a.variantId || ""}`.localeCompare(`${b.productId}:${b.variantId || ""}`)
  );

  for (const item of sorted) {
    const inv = await lockInventoryRow(client, item.productId, item.variantId || null);
    if (!inv) {
      throw AppError.conflict(
        `Inventory record missing for product "${item.productName || item.productId}"`,
        "INVENTORY_NOT_FOUND"
      );
    }

    const available = Number(inv.quantity_on_hand) - Number(inv.quantity_reserved);
    if (available < item.quantity) {
      const label = inv.variant_title ? `${inv.product_name} (${inv.variant_title})` : inv.product_name;
      throw AppError.conflict(
        `Insufficient stock for "${label}". Requested ${item.quantity}, available ${Math.max(0, available)}.`,
        "INSUFFICIENT_STOCK",
        {
          productId: item.productId,
          variantId: item.variantId || null,
          requested: item.quantity,
          available: Math.max(0, available),
        }
      );
    }

    await client.query(
      `UPDATE inventory
       SET quantity_reserved = quantity_reserved + $2
       WHERE id = $1`,
      [inv.id, item.quantity]
    );

    await client.query(
      `INSERT INTO inventory_movements
        (inventory_id, product_id, variant_id, order_id, delta_on_hand, delta_reserved, reason, actor_user_id)
       VALUES ($1, $2, $3, $4, 0, $5, 'checkout_reservation', $6)`,
      [inv.id, item.productId, item.variantId || null, orderId, item.quantity, actorUserId]
    );
  }
}

export async function commitReservedInventory(client, items, orderId, actorUserId = null) {
  const sorted = [...items].sort((a, b) =>
    `${a.productId}:${a.variantId || ""}`.localeCompare(`${b.productId}:${b.variantId || ""}`)
  );

  for (const item of sorted) {
    const inv = await lockInventoryRow(client, item.productId, item.variantId || null);
    if (!inv) continue;

    const releaseReserved = Math.min(Number(inv.quantity_reserved), item.quantity);
    if (Number(inv.quantity_on_hand) < item.quantity) {
      throw AppError.conflict("Stock level inconsistency detected while committing order", "INVENTORY_CONFLICT");
    }

    await client.query(
      `UPDATE inventory
       SET quantity_on_hand = quantity_on_hand - $2,
           quantity_reserved = quantity_reserved - $3
       WHERE id = $1`,
      [inv.id, item.quantity, releaseReserved]
    );

    await client.query(
      `INSERT INTO inventory_movements
        (inventory_id, product_id, variant_id, order_id, delta_on_hand, delta_reserved, reason, actor_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'order_confirmed', $7)`,
      [inv.id, item.productId, item.variantId || null, orderId, -item.quantity, -releaseReserved, actorUserId]
    );
  }
}

export async function releaseReservedInventory(
  client,
  items,
  orderId,
  reason = "reservation_released",
  actorUserId = null
) {
  const sorted = [...items].sort((a, b) =>
    `${a.productId}:${a.variantId || ""}`.localeCompare(`${b.productId}:${b.variantId || ""}`)
  );

  for (const item of sorted) {
    const inv = await lockInventoryRow(client, item.productId, item.variantId || null);
    if (!inv) continue;

    const releaseQty = Math.min(Number(inv.quantity_reserved), item.quantity);
    if (releaseQty <= 0) continue;

    await client.query(
      `UPDATE inventory
       SET quantity_reserved = quantity_reserved - $2
       WHERE id = $1`,
      [inv.id, releaseQty]
    );

    await client.query(
      `INSERT INTO inventory_movements
        (inventory_id, product_id, variant_id, order_id, delta_on_hand, delta_reserved, reason, actor_user_id)
       VALUES ($1, $2, $3, $4, 0, $5, $6, $7)`,
      [inv.id, item.productId, item.variantId || null, orderId, -releaseQty, reason, actorUserId]
    );
  }
}

export async function restockOrderInventory(
  client,
  items,
  orderId,
  reason = "order_cancelled_restock",
  actorUserId = null
) {
  const sorted = [...items].sort((a, b) =>
    `${a.productId}:${a.variantId || ""}`.localeCompare(`${b.productId}:${b.variantId || ""}`)
  );

  for (const item of sorted) {
    if (!item.productId) continue;
    const inv = await lockInventoryRow(client, item.productId, item.variantId || null);
    if (!inv) continue;

    await client.query(
      `UPDATE inventory
       SET quantity_on_hand = quantity_on_hand + $2
       WHERE id = $1`,
      [inv.id, item.quantity]
    );

    await client.query(
      `INSERT INTO inventory_movements
        (inventory_id, product_id, variant_id, order_id, delta_on_hand, delta_reserved, reason, actor_user_id)
       VALUES ($1, $2, $3, $4, $5, 0, $6, $7)`,
      [inv.id, item.productId, item.variantId || null, orderId, item.quantity, reason, actorUserId]
    );
  }
}

export async function listInventory({ page = 1, limit = 20, lowStockOnly = false, search = null } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (lowStockOnly) {
    conditions.push("(i.quantity_on_hand - i.quantity_reserved) <= i.low_stock_threshold");
  }
  if (search) {
    conditions.push(`(p.name ILIKE $${idx} OR p.sku ILIKE $${idx} OR pv.sku ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT i.*,
              (i.quantity_on_hand - i.quantity_reserved) AS available_stock,
              p.name AS product_name,
              p.sku AS product_sku,
              p.status AS product_status,
              pv.title AS variant_title,
              pv.sku AS variant_sku
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       LEFT JOIN product_variants pv ON pv.id = i.variant_id
       ${whereClause}
       ORDER BY (i.quantity_on_hand - i.quantity_reserved) ASC, p.name ASC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       LEFT JOIN product_variants pv ON pv.id = i.variant_id
       ${whereClause}`,
      params
    ),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      productId: r.product_id,
      variantId: r.variant_id,
      productName: r.product_name,
      variantTitle: r.variant_title,
      sku: r.variant_sku || r.product_sku,
      productStatus: r.product_status,
      quantityOnHand: r.quantity_on_hand,
      quantityReserved: r.quantity_reserved,
      availableStock: Math.max(0, Number(r.available_stock)),
      lowStockThreshold: r.low_stock_threshold,
      isLowStock: Number(r.available_stock) <= r.low_stock_threshold,
      updatedAt: r.updated_at,
    })),
    total: countRes.rows[0].total,
  };
}
