import { query, withTransaction } from "../config/database.js";

function mapAddressRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listUserAddresses(userId) {
  const res = await query(
    `SELECT * FROM user_addresses
     WHERE user_id = $1
     ORDER BY is_default DESC, created_at DESC`,
    [userId]
  );
  return res.rows.map(mapAddressRow);
}

export async function findAddressByIdForUser(addressId, userId) {
  const res = await query(
    `SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2`,
    [addressId, userId]
  );
  return mapAddressRow(res.rows[0]);
}

export async function createAddress(userId, input) {
  return withTransaction(async (client) => {
    const countRes = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM user_addresses WHERE user_id = $1",
      [userId]
    );
    const shouldBeDefault = input.isDefault || countRes.rows[0].cnt === 0;

    if (shouldBeDefault) {
      await client.query(
        "UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE",
        [userId]
      );
    }

    const res = await client.query(
      `INSERT INTO user_addresses
        (user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        userId,
        input.label,
        input.recipientName,
        input.phone,
        input.line1,
        input.line2 ?? null,
        input.city,
        input.state,
        input.postalCode,
        input.country,
        shouldBeDefault,
      ]
    );
    return mapAddressRow(res.rows[0]);
  });
}

export async function updateAddress(userId, addressId, input) {
  return withTransaction(async (client) => {
    const existing = await client.query(
      "SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [addressId, userId]
    );
    if (existing.rowCount === 0) return null;

    if (input.isDefault === true) {
      await client.query(
        "UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE AND id <> $2",
        [userId, addressId]
      );
    }

    const fieldMap = {
      label: "label",
      recipientName: "recipient_name",
      phone: "phone",
      line1: "line1",
      line2: "line2",
      city: "city",
      state: "state",
      postalCode: "postal_code",
      country: "country",
      isDefault: "is_default",
    };

    const sets = [];
    const params = [addressId, userId];
    let idx = 3;

    for (const [key, col] of Object.entries(fieldMap)) {
      if (input[key] !== undefined) {
        sets.push(`${col} = $${idx++}`);
        params.push(input[key]);
      }
    }

    const res = await client.query(
      `UPDATE user_addresses SET ${sets.join(", ")} WHERE id = $1 AND user_id = $2 RETURNING *`,
      params
    );
    return mapAddressRow(res.rows[0]);
  });
}

export async function setDefaultAddress(userId, addressId) {
  return withTransaction(async (client) => {
    const existing = await client.query(
      "SELECT id FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [addressId, userId]
    );
    if (existing.rowCount === 0) return null;

    await client.query(
      "UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE AND id <> $2",
      [userId, addressId]
    );
    const res = await client.query(
      "UPDATE user_addresses SET is_default = TRUE WHERE id = $1 AND user_id = $2 RETURNING *",
      [addressId, userId]
    );
    return mapAddressRow(res.rows[0]);
  });
}

export async function deleteAddress(userId, addressId) {
  return withTransaction(async (client) => {
    const deleted = await client.query(
      "DELETE FROM user_addresses WHERE id = $1 AND user_id = $2 RETURNING *",
      [addressId, userId]
    );
    if (deleted.rowCount === 0) return null;

    if (deleted.rows[0].is_default) {
      await client.query(
        `UPDATE user_addresses
         SET is_default = TRUE
         WHERE id = (
           SELECT id FROM user_addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1
         )`,
        [userId]
      );
    }
    return mapAddressRow(deleted.rows[0]);
  });
}

export async function listWishlist(userId) {
  const res = await query(
    `SELECT
       w.id, w.product_id, w.variant_id, w.created_at,
       p.name AS product_name, p.slug AS product_slug, p.price_paise, p.compare_at_price_paise,
       p.currency, p.is_active, p.status,
       pv.title AS variant_title, pv.price_paise AS variant_price_paise,
       (
         SELECT url FROM product_images pi
         WHERE pi.product_id = p.id
         ORDER BY pi.is_primary DESC, pi.sort_order ASC
         LIMIT 1
       ) AS image_url,
       COALESCE(
         (SELECT (i.quantity_on_hand - i.quantity_reserved) FROM inventory i
          WHERE i.product_id = p.id AND (
            (w.variant_id IS NULL AND i.variant_id IS NULL) OR i.variant_id = w.variant_id
          ) LIMIT 1),
         0
       ) AS available_stock
     FROM wishlists w
     JOIN products p ON p.id = w.product_id
     LEFT JOIN product_variants pv ON pv.id = w.variant_id
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC`,
    [userId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    variantId: r.variant_id,
    productName: r.product_name,
    productSlug: r.product_slug,
    variantTitle: r.variant_title,
    pricePaise: Number(r.variant_price_paise ?? r.price_paise),
    compareAtPricePaise: r.compare_at_price_paise ? Number(r.compare_at_price_paise) : null,
    currency: r.currency,
    imageUrl: r.image_url,
    inStock: Number(r.available_stock) > 0 && r.is_active && r.status === "active",
    availableStock: Math.max(0, Number(r.available_stock)),
    createdAt: r.created_at,
  }));
}

export async function addWishlistItem(userId, productId, variantId = null) {
  if (variantId) {
    const res = await query(
      `INSERT INTO wishlists (user_id, product_id, variant_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id, variant_id) WHERE variant_id IS NOT NULL DO NOTHING
       RETURNING *`,
      [userId, productId, variantId]
    );
    return { item: res.rows[0] || null, inserted: res.rowCount > 0 };
  }
  const res = await query(
    `INSERT INTO wishlists (user_id, product_id, variant_id)
     VALUES ($1, $2, NULL)
     ON CONFLICT (user_id, product_id) WHERE variant_id IS NULL DO NOTHING
     RETURNING *`,
    [userId, productId]
  );
  return { item: res.rows[0] || null, inserted: res.rowCount > 0 };
}

export async function removeWishlistItem(userId, productId, variantId = null) {
  const res = variantId
    ? await query(
        "DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2 AND variant_id = $3 RETURNING id",
        [userId, productId, variantId]
      )
    : await query(
        "DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2 RETURNING id",
        [userId, productId]
      );
  return res.rowCount > 0;
}

export async function listUserNotifications(userId, { limit = 20, offset = 0 } = {}) {
  const [rowsRes, countRes, unreadRes] = await Promise.all([
    query(
      `SELECT id, type, channel, title, message, metadata, is_read, read_at, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    ),
    query("SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1", [userId]),
    query("SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND is_read = FALSE", [
      userId,
    ]),
  ]);

  return {
    items: rowsRes.rows,
    total: countRes.rows[0].total,
    unreadCount: unreadRes.rows[0].unread,
  };
}

export async function markNotificationRead(userId, notificationId) {
  const res = await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2
     RETURNING id, type, title, message, is_read, read_at, created_at`,
    [notificationId, userId]
  );
  return res.rows[0] || null;
}

export async function markAllNotificationsRead(userId) {
  const res = await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return res.rowCount;
}

export async function updateNotificationPreferences(userId, preferences) {
  const res = await query(
    `UPDATE users
     SET notification_preferences = notification_preferences || $2::jsonb
     WHERE id = $1
     RETURNING notification_preferences`,
    [userId, JSON.stringify(preferences)]
  );
  return res.rows[0]?.notification_preferences || null;
}
