import { query, withTransaction } from "../config/database.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapReviewRow(row) {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    authorName: row.author_name || "Customer",
    orderId: row.order_id,
    rating: Number(row.rating),
    title: row.title,
    comment: row.comment,
    isVerifiedPurchase: row.is_verified_purchase,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function recalculateProductRating(client, productId) {
  const aggRes = await client.query(
    `SELECT
       COUNT(*)::int AS review_count,
       COALESCE(ROUND(AVG(rating)::numeric, 2), 0.00) AS avg_rating
     FROM reviews
     WHERE product_id = $1 AND status = 'published'`,
    [productId]
  );
  const { review_count, avg_rating } = aggRes.rows[0];
  await client.query(
    "UPDATE products SET review_count = $2, avg_rating = $3 WHERE id = $1",
    [productId, review_count, avg_rating]
  );
}

export async function resolveProductId(idOrSlug) {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const res = await query(
    `SELECT id FROM products WHERE ${isUuid ? "id = $1" : "slug = $1"} LIMIT 1`,
    [idOrSlug]
  );
  return res.rows[0]?.id || null;
}

export async function listProductReviews(productId, { page = 1, limit = 10, rating = null, sort = "newest" }) {
  const conditions = ["r.product_id = $1", "r.status = 'published'"];
  const params = [productId];
  let idx = 2;

  if (rating) {
    conditions.push(`r.rating = $${idx++}`);
    params.push(rating);
  }

  const orderBy =
    sort === "highest"
      ? "r.rating DESC, r.created_at DESC"
      : sort === "lowest"
        ? "r.rating ASC, r.created_at DESC"
        : "r.created_at DESC";

  const whereClause = `WHERE ${conditions.join(" AND ")}`;
  const offset = (page - 1) * limit;

  const [rowsRes, countRes, distRes] = await Promise.all([
    query(
      `SELECT r.*, u.full_name AS author_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM reviews r ${whereClause}`, params),
    query(
      `SELECT rating, COUNT(*)::int AS cnt
       FROM reviews
       WHERE product_id = $1 AND status = 'published'
       GROUP BY rating`,
      [productId]
    ),
  ]);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalPublished = 0;
  let weightedSum = 0;
  for (const row of distRes.rows) {
    distribution[row.rating] = row.cnt;
    totalPublished += row.cnt;
    weightedSum += row.rating * row.cnt;
  }

  return {
    items: rowsRes.rows.map(mapReviewRow),
    total: countRes.rows[0].total,
    summary: {
      averageRating: totalPublished > 0 ? Number((weightedSum / totalPublished).toFixed(2)) : 0,
      totalReviews: totalPublished,
      distribution,
    },
  };
}

export async function findVerifiedPurchaseOrder(userId, productId) {
  const res = await query(
    `SELECT o.id
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1
       AND oi.product_id = $2
       AND o.status IN ('confirmed', 'processing', 'shipped', 'delivered')
     ORDER BY o.created_at DESC
     LIMIT 1`,
    [userId, productId]
  );
  return res.rows[0]?.id || null;
}

export async function createReview({ productId, userId, orderId, rating, title, comment, isVerifiedPurchase }) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO reviews (product_id, user_id, order_id, rating, title, comment, is_verified_purchase, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'published')
       RETURNING *`,
      [productId, userId, orderId, rating, title ?? null, comment ?? null, isVerifiedPurchase]
    );
    await recalculateProductRating(client, productId);
    const authorRes = await client.query("SELECT full_name FROM users WHERE id = $1", [userId]);
    return mapReviewRow({ ...res.rows[0], author_name: authorRes.rows[0]?.full_name });
  });
}

export async function findReviewById(reviewId) {
  const res = await query(
    `SELECT r.*, u.full_name AS author_name
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.id = $1`,
    [reviewId]
  );
  return res.rows[0] || null;
}

export async function updateReview(reviewId, productId, input) {
  return withTransaction(async (client) => {
    const sets = [];
    const params = [reviewId];
    let idx = 2;
    if (input.rating !== undefined) {
      sets.push(`rating = $${idx++}`);
      params.push(input.rating);
    }
    if (input.title !== undefined) {
      sets.push(`title = $${idx++}`);
      params.push(input.title);
    }
    if (input.comment !== undefined) {
      sets.push(`comment = $${idx++}`);
      params.push(input.comment);
    }

    const res = await client.query(
      `UPDATE reviews SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
      params
    );
    await recalculateProductRating(client, productId);
    return res.rows[0];
  });
}

export async function deleteReview(reviewId, productId) {
  return withTransaction(async (client) => {
    await client.query("DELETE FROM reviews WHERE id = $1", [reviewId]);
    await recalculateProductRating(client, productId);
  });
}
