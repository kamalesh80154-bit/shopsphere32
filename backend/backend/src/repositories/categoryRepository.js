import { query, withTransaction } from "../config/database.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapCategoryRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    isActive: row.is_active,
    sortOrder: row.sort_order,
    archivedAt: row.archived_at,
    productCount: row.product_count !== undefined ? Number(row.product_count) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCategories({
  page = 1,
  limit = 50,
  search = null,
  parentId = null,
  includeInactive = false,
}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (!includeInactive) {
    conditions.push("c.is_active = TRUE AND c.archived_at IS NULL");
  }
  if (search) {
    conditions.push(`(c.name ILIKE $${idx} OR c.description ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }
  if (parentId) {
    conditions.push(`c.parent_id = $${idx}`);
    params.push(parentId);
    idx += 1;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT c.*,
              COUNT(p.id) FILTER (WHERE p.status = 'active' AND p.is_active = TRUE)::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*)::int AS total FROM categories c ${whereClause}`, params),
  ]);

  return {
    items: rowsRes.rows.map(mapCategoryRow),
    total: countRes.rows[0].total,
  };
}

export async function findCategoryByIdOrSlug(idOrSlug, { includeInactive = false } = {}) {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const activeFilter = includeInactive ? "" : "AND c.is_active = TRUE AND c.archived_at IS NULL";
  const res = await query(
    `SELECT c.*,
            COUNT(p.id) FILTER (WHERE p.status = 'active' AND p.is_active = TRUE)::int AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     WHERE ${isUuid ? "c.id = $1" : "c.slug = $1"} ${activeFilter}
     GROUP BY c.id`,
    [idOrSlug]
  );
  return mapCategoryRow(res.rows[0]);
}

export async function findCategoryById(id) {
  const res = await query(
    `SELECT c.*, COUNT(p.id)::int AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     WHERE c.id = $1
     GROUP BY c.id`,
    [id]
  );
  return mapCategoryRow(res.rows[0]);
}

export async function createCategory(input) {
  const res = await query(
    `INSERT INTO categories (parent_id, name, slug, description, image_url, is_active, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.parentId ?? null,
      input.name,
      input.slug,
      input.description ?? null,
      input.imageUrl ?? null,
      input.isActive ?? true,
      input.sortOrder ?? 0,
    ]
  );
  return mapCategoryRow(res.rows[0]);
}

export async function updateCategory(id, input) {
  const fieldMap = {
    parentId: "parent_id",
    name: "name",
    slug: "slug",
    description: "description",
    imageUrl: "image_url",
    isActive: "is_active",
    sortOrder: "sort_order",
  };

  const sets = [];
  const params = [id];
  let idx = 2;

  for (const [key, col] of Object.entries(fieldMap)) {
    if (input[key] !== undefined) {
      sets.push(`${col} = $${idx++}`);
      params.push(input[key]);
    }
  }
  if (input.isActive === true) {
    sets.push("archived_at = NULL");
  }

  const res = await query(
    `UPDATE categories SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
    params
  );
  return mapCategoryRow(res.rows[0]);
}

export async function archiveCategory(id) {
  const res = await query(
    `UPDATE categories
     SET is_active = FALSE, archived_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id]
  );
  return mapCategoryRow(res.rows[0]);
}

export async function deleteCategoryWithReassign(id, reassignToId = null) {
  return withTransaction(async (client) => {
    if (reassignToId) {
      await client.query("UPDATE products SET category_id = $2 WHERE category_id = $1", [
        id,
        reassignToId,
      ]);
    }
    const res = await client.query("DELETE FROM categories WHERE id = $1 RETURNING *", [id]);
    return mapCategoryRow(res.rows[0]);
  });
}
