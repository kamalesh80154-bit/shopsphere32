import { query, withTransaction } from "../config/database.js";

export async function findActiveCartByUserId(userId, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    "SELECT * FROM carts WHERE user_id = $1 AND status = 'active' LIMIT 1",
    [userId]
  );
  return res.rows[0] || null;
}

export async function findActiveCartByGuestHash(guestTokenHash, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    "SELECT * FROM carts WHERE guest_token_hash = $1 AND status = 'active' LIMIT 1",
    [guestTokenHash]
  );
  return res.rows[0] || null;
}

export async function createCart({ userId = null, guestTokenHash = null }, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `INSERT INTO carts (user_id, guest_token_hash, status)
     VALUES ($1, $2, 'active')
     RETURNING *`,
    [userId, guestTokenHash]
  );
  return res.rows[0];
}

export async function getCartItemsDetailed(cartId, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT
       ci.id,
       ci.cart_id,
       ci.product_id,
       ci.variant_id,
       ci.quantity,
       p.name AS product_name,
       p.slug AS product_slug,
       p.sku AS product_sku,
       p.price_paise AS product_price_paise,
       p.tax_rate_bps,
       p.currency,
       p.is_active AS product_is_active,
       p.status AS product_status,
       pv.title AS variant_title,
       pv.sku AS variant_sku,
       pv.price_paise AS variant_price_paise,
       pv.is_active AS variant_is_active,
       (
         SELECT pi.url FROM product_images pi
         WHERE pi.product_id = p.id
         ORDER BY pi.is_primary DESC, pi.sort_order ASC
         LIMIT 1
       ) AS image_url,
       COALESCE(
         (SELECT (i.quantity_on_hand - i.quantity_reserved)
          FROM inventory i
          WHERE i.product_id = ci.product_id
            AND ((ci.variant_id IS NULL AND i.variant_id IS NULL) OR i.variant_id = ci.variant_id)
          LIMIT 1),
         0
       )::int AS available_stock
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     LEFT JOIN product_variants pv ON pv.id = ci.variant_id
     WHERE ci.cart_id = $1
     ORDER BY ci.created_at ASC`,
    [cartId]
  );
  return res.rows;
}

export async function findCartItemById(cartId, itemId) {
  const res = await query(
    "SELECT * FROM cart_items WHERE id = $1 AND cart_id = $2",
    [itemId, cartId]
  );
  return res.rows[0] || null;
}

export async function findExistingCartLine(cartId, productId, variantId = null, dbClient = null) {
  const executor = dbClient || { query };
  const res = variantId
    ? await executor.query(
        "SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2 AND variant_id = $3",
        [cartId, productId, variantId]
      )
    : await executor.query(
        "SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2 AND variant_id IS NULL",
        [cartId, productId]
      );
  return res.rows[0] || null;
}

export async function upsertCartItem(cartId, productId, variantId, quantity, dbClient = null) {
  const executor = dbClient || { query };
  const existing = await findExistingCartLine(cartId, productId, variantId, executor);
  if (existing) {
    const res = await executor.query(
      "UPDATE cart_items SET quantity = $2 WHERE id = $1 RETURNING *",
      [existing.id, quantity]
    );
    return res.rows[0];
  }
  const res = await executor.query(
    `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [cartId, productId, variantId, quantity]
  );
  return res.rows[0];
}

export async function updateCartItemQuantity(cartId, itemId, quantity) {
  const res = await query(
    "UPDATE cart_items SET quantity = $3 WHERE id = $1 AND cart_id = $2 RETURNING *",
    [itemId, cartId, quantity]
  );
  return res.rows[0] || null;
}

export async function removeCartItem(cartId, itemId) {
  const res = await query(
    "DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING id",
    [itemId, cartId]
  );
  return res.rowCount > 0;
}

export async function clearCartItems(cartId, dbClient = null) {
  const executor = dbClient || { query };
  await executor.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
  await executor.query("UPDATE carts SET coupon_id = NULL WHERE id = $1", [cartId]);
}

export async function setCartCoupon(cartId, couponId) {
  await query("UPDATE carts SET coupon_id = $2 WHERE id = $1", [cartId, couponId]);
}

export async function markCartConverted(cartId, dbClient = null) {
  const executor = dbClient || { query };
  await executor.query("UPDATE carts SET status = 'converted' WHERE id = $1", [cartId]);
}

export async function mergeGuestCartIntoUserCart(userId, guestTokenHash) {
  if (!guestTokenHash) return null;

  return withTransaction(async (client) => {
    const guestCart = await findActiveCartByGuestHash(guestTokenHash, client);
    if (!guestCart) return null;

    let userCart = await findActiveCartByUserId(userId, client);
    if (!userCart) {
      await client.query(
        "UPDATE carts SET user_id = $1, guest_token_hash = NULL WHERE id = $2",
        [userId, guestCart.id]
      );
      return guestCart.id;
    }

    if (userCart.id === guestCart.id) return userCart.id;

    const guestItems = await getCartItemsDetailed(guestCart.id, client);
    for (const item of guestItems) {
      const existing = await findExistingCartLine(
        userCart.id,
        item.product_id,
        item.variant_id,
        client
      );
      const maxAllowed = Math.max(1, Math.min(100, item.available_stock || 100));
      const nextQty = Math.min(maxAllowed, (existing?.quantity || 0) + item.quantity);
      if (item.available_stock > 0 && item.product_is_active && item.product_status === "active") {
        await upsertCartItem(userCart.id, item.product_id, item.variant_id, nextQty, client);
      }
    }

    if (!userCart.coupon_id && guestCart.coupon_id) {
      await client.query("UPDATE carts SET coupon_id = $2 WHERE id = $1", [
        userCart.id,
        guestCart.coupon_id,
      ]);
    }

    await client.query("DELETE FROM carts WHERE id = $1", [guestCart.id]);
    return userCart.id;
  });
}
