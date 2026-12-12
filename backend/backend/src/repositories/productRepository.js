import { query, withTransaction } from '../config/database.js';
import { toRupees } from '../utils/money.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SORT_SQL = {
  newest: 'p.created_at DESC',
  price_asc: 'p.price_paise ASC, p.created_at DESC',
  price_desc: 'p.price_paise DESC, p.created_at DESC',
  rating_desc: 'p.avg_rating DESC, p.review_count DESC, p.created_at DESC',
  featured: 'p.is_featured DESC, p.created_at DESC',
  name_asc: 'p.name ASC',
};

function mapProductListRow(row) {
  const availableStock = Math.max(0, Number(row.available_stock || 0));
  const pricePaise = Number(row.price_paise);
  const compareAtPricePaise =
    row.compare_at_price_paise !== null ? Number(row.compare_at_price_paise) : null;

  return {
    id: row.id,
    categoryId: row.category_id,
    category: row.category_name
      ? {
          id: row.category_id,
          name: row.category_name,
          slug: row.category_slug,
        }
      : null,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    shortDescription: row.short_description,
    brand: row.brand,
    pricePaise,
    price: toRupees(pricePaise),
    compareAtPricePaise,
    compareAtPrice: compareAtPricePaise !== null ? toRupees(compareAtPricePaise) : null,
    taxRateBps: row.tax_rate_bps,
    currency: row.currency,
    isFeatured: row.is_featured,
    isActive: row.is_active,
    status: row.status,
    avgRating: Number(row.avg_rating || 0),
    reviewCount: Number(row.review_count || 0),
    primaryImage: row.primary_image_url || null,
    variantCount: Number(row.variant_count || 0),
    availableStock,
    inStock: availableStock > 0 && row.is_active && row.status === 'active',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listProducts(filters = {}, { includeNonActive = false } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (!includeNonActive) {
    conditions.push("p.status = 'active' AND p.is_active = TRUE AND c.is_active = TRUE");
  } else if (filters.status && filters.status !== 'all') {
    conditions.push(`p.status = $${idx++}`);
    params.push(filters.status);
  }

  if (filters.search) {
    conditions.push(
      `(p.name ILIKE $${idx} OR p.short_description ILIKE $${idx} OR p.description ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.sku ILIKE $${idx})`,
    );
    params.push(`%${filters.search}%`);
    idx += 1;
  }

  if (filters.category) {
    if (UUID_REGEX.test(filters.category)) {
      conditions.push(`p.category_id = $${idx++}`);
    } else {
      conditions.push(`c.slug = $${idx++}`);
    }
    params.push(filters.category);
  }

  if (filters.brand) {
    conditions.push(`LOWER(p.brand) = LOWER($${idx++})`);
    params.push(filters.brand);
  }

  if (filters.minPricePaise !== undefined) {
    conditions.push(`p.price_paise >= $${idx++}`);
    params.push(filters.minPricePaise);
  }

  if (filters.maxPricePaise !== undefined) {
    conditions.push(`p.price_paise <= $${idx++}`);
    params.push(filters.maxPricePaise);
  }

  if (filters.featured !== undefined) {
    conditions.push(`p.is_featured = $${idx++}`);
    params.push(filters.featured);
  }

  const stockExpr = `
    COALESCE(
      (SELECT SUM(GREATEST(i.quantity_on_hand - i.quantity_reserved, 0))
       FROM inventory i
       WHERE i.product_id = p.id AND (i.variant_id IS NULL OR EXISTS (SELECT 1 FROM product_variants active_variant WHERE active_variant.id=i.variant_id AND active_variant.is_active))),
      0
    )
  `;

  if (filters.inStock === true) {
    conditions.push(`${stockExpr} > 0`);
  } else if (filters.inStock === false) {
    conditions.push(`${stockExpr} = 0`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = SORT_SQL[filters.sort] || SORT_SQL.newest;
  const page = filters.page || 1;
  const limit = filters.limit || 12;
  const offset = (page - 1) * limit;

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT p.*,
              c.name AS category_name,
              c.slug AS category_slug,
              ${stockExpr}::int AS available_stock,
              (SELECT COUNT(*)::int FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = TRUE) AS variant_count,
              (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image_url
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY ${orderBy}, p.id
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${whereClause}`,
      params,
    ),
  ]);

  return {
    items: rowsRes.rows.map(mapProductListRow),
    total: countRes.rows[0].total,
  };
}

export async function findProductDetail(idOrSlug, { includeNonActive = false } = {}) {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const statusCond = includeNonActive ? '' : "AND p.status = 'active' AND p.is_active = TRUE";

  const prodRes = await query(
    `SELECT p.*,
            c.name AS category_name,
            c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE ${isUuid ? 'p.id = $1' : 'p.slug = $1'} ${statusCond}`,
    [idOrSlug],
  );

  if (prodRes.rowCount === 0) return null;
  const row = prodRes.rows[0];

  const [imagesRes, variantsRes, baseInventoryRes] = await Promise.all([
    query(
      `SELECT id, url, alt_text, storage_provider, is_primary, sort_order, created_at
       FROM product_images
       WHERE product_id = $1
       ORDER BY is_primary DESC, sort_order ASC, created_at ASC`,
      [row.id],
    ),
    query(
      `SELECT pv.*,
              COALESCE(i.quantity_on_hand, 0) AS quantity_on_hand,
              COALESCE(i.quantity_reserved, 0) AS quantity_reserved,
              COALESCE(i.low_stock_threshold, 5) AS low_stock_threshold
       FROM product_variants pv
       LEFT JOIN inventory i ON i.variant_id = pv.id
       WHERE pv.product_id = $1 ${includeNonActive ? '' : 'AND pv.is_active = TRUE'}
       ORDER BY pv.created_at ASC`,
      [row.id],
    ),
    query(
      `SELECT id, quantity_on_hand, quantity_reserved, low_stock_threshold
       FROM inventory
       WHERE product_id = $1 AND variant_id IS NULL`,
      [row.id],
    ),
  ]);

  const variants = variantsRes.rows.map((v) => {
    const avail = Math.max(0, Number(v.quantity_on_hand) - Number(v.quantity_reserved));
    const vPrice = Number(v.price_paise);
    const vCompare = v.compare_at_price_paise !== null ? Number(v.compare_at_price_paise) : null;
    return {
      id: v.id,
      sku: v.sku,
      title: v.title,
      attributes: v.attributes,
      pricePaise: vPrice,
      price: toRupees(vPrice),
      compareAtPricePaise: vCompare,
      compareAtPrice: vCompare !== null ? toRupees(vCompare) : null,
      isActive: v.is_active,
      availableStock: avail,
      inStock: avail > 0 && v.is_active,
    };
  });

  let availableStock = 0;
  if (variants.length > 0) {
    availableStock = variants.reduce((sum, v) => sum + (v.isActive ? v.availableStock : 0), 0);
  } else if (baseInventoryRes.rowCount > 0) {
    const inv = baseInventoryRes.rows[0];
    availableStock = Math.max(0, Number(inv.quantity_on_hand) - Number(inv.quantity_reserved));
  }

  const pricePaise = Number(row.price_paise);
  const compareAtPricePaise =
    row.compare_at_price_paise !== null ? Number(row.compare_at_price_paise) : null;

  return {
    id: row.id,
    categoryId: row.category_id,
    category: {
      id: row.category_id,
      name: row.category_name,
      slug: row.category_slug,
    },
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    shortDescription: row.short_description,
    description: row.description,
    brand: row.brand,
    pricePaise,
    price: toRupees(pricePaise),
    compareAtPricePaise,
    compareAtPrice: compareAtPricePaise !== null ? toRupees(compareAtPricePaise) : null,
    taxRateBps: row.tax_rate_bps,
    currency: row.currency,
    isFeatured: row.is_featured,
    isActive: row.is_active,
    status: row.status,
    avgRating: Number(row.avg_rating || 0),
    reviewCount: Number(row.review_count || 0),
    metadata: row.metadata,
    images: imagesRes.rows.map((img) => ({
      id: img.id,
      url: img.url,
      altText: img.alt_text,
      storageProvider: img.storage_provider,
      isPrimary: img.is_primary,
      sortOrder: img.sort_order,
    })),
    variants,
    availableStock,
    inStock: availableStock > 0 && row.is_active && row.status === 'active',
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findRelatedProducts(productId, categoryId, limit = 4) {
  const res = await query(
    `SELECT p.*,
            c.name AS category_name,
            c.slug AS category_slug,
            COALESCE(
              (SELECT SUM(GREATEST(i.quantity_on_hand - i.quantity_reserved, 0))
               FROM inventory i WHERE i.product_id = p.id),
              0
            )::int AS available_stock,
            (SELECT COUNT(*)::int FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = TRUE) AS variant_count,
            (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image_url
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.category_id = $1
       AND p.id <> $2
       AND p.status = 'active'
       AND p.is_active = TRUE
     ORDER BY p.is_featured DESC, p.avg_rating DESC, p.created_at DESC
     LIMIT $3`,
    [categoryId, productId, limit],
  );
  return res.rows.map(mapProductListRow);
}

export async function createProductWithRelations(input, actorUserId) {
  return withTransaction(async (client) => {
    const prodRes = await client.query(
      `INSERT INTO products
        (category_id, name, slug, sku, short_description, description, brand, price_paise, compare_at_price_paise, tax_rate_bps, currency, is_featured, is_active, status, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)
       RETURNING id`,
      [
        input.categoryId,
        input.name,
        input.slug,
        input.sku,
        input.shortDescription ?? null,
        input.description ?? null,
        input.brand ?? null,
        input.pricePaise,
        input.compareAtPricePaise ?? null,
        input.taxRateBps ?? 1800,
        input.currency ?? 'INR',
        Boolean(input.isFeatured),
        input.isActive ?? true,
        input.status ?? 'active',
        JSON.stringify(input.metadata || {}),
      ],
    );

    const productId = prodRes.rows[0].id;

    if (input.images?.length) {
      let hasPrimary = input.images.some((img) => img.isPrimary);
      for (let i = 0; i < input.images.length; i += 1) {
        const img = input.images[i];
        const isPrimary = hasPrimary ? Boolean(img.isPrimary) : i === 0;
        if (isPrimary) hasPrimary = true;
        await client.query(
          `INSERT INTO product_images (product_id, url, alt_text, storage_provider, is_primary, sort_order)
           VALUES ($1, $2, $3, 'external', $4, $5)`,
          [productId, img.url, img.altText ?? input.name, isPrimary, img.sortOrder ?? i],
        );
      }
    }

    if (input.variants?.length) {
      for (const variant of input.variants) {
        const varRes = await client.query(
          `INSERT INTO product_variants (product_id, sku, title, attributes, price_paise, compare_at_price_paise, is_active)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
           RETURNING id`,
          [
            productId,
            variant.sku,
            variant.title,
            JSON.stringify(variant.attributes || {}),
            variant.pricePaise,
            variant.compareAtPricePaise ?? null,
            variant.isActive ?? true,
          ],
        );
        const variantId = varRes.rows[0].id;
        const invRes = await client.query(
          `INSERT INTO inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
           VALUES ($1, $2, $3, 0, $4)
           RETURNING id`,
          [productId, variantId, variant.initialStock ?? 0, variant.lowStockThreshold ?? 5],
        );
        if ((variant.initialStock ?? 0) > 0) {
          await client.query(
            `INSERT INTO inventory_movements (inventory_id, product_id, variant_id, delta_on_hand, delta_reserved, reason, actor_user_id)
             VALUES ($1, $2, $3, $4, 0, 'initial_stock', $5)`,
            [invRes.rows[0].id, productId, variantId, variant.initialStock, actorUserId],
          );
        }
      }
    } else {
      const invRes = await client.query(
        `INSERT INTO inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
         VALUES ($1, NULL, $2, 0, $3)
         RETURNING id`,
        [productId, input.initialStock ?? 0, input.lowStockThreshold ?? 5],
      );
      if ((input.initialStock ?? 0) > 0) {
        await client.query(
          `INSERT INTO inventory_movements (inventory_id, product_id, variant_id, delta_on_hand, delta_reserved, reason, actor_user_id)
           VALUES ($1, $2, NULL, $3, 0, 'initial_stock', $4)`,
          [invRes.rows[0].id, productId, input.initialStock, actorUserId],
        );
      }
    }

    return productId;
  });
}

export async function updateProductFields(id, input) {
  const fieldMap = {
    categoryId: 'category_id',
    name: 'name',
    slug: 'slug',
    sku: 'sku',
    shortDescription: 'short_description',
    description: 'description',
    brand: 'brand',
    pricePaise: 'price_paise',
    compareAtPricePaise: 'compare_at_price_paise',
    taxRateBps: 'tax_rate_bps',
    currency: 'currency',
    isFeatured: 'is_featured',
    isActive: 'is_active',
    status: 'status',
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

  if (input.metadata !== undefined) {
    sets.push(`metadata = $${idx++}::jsonb`);
    params.push(JSON.stringify(input.metadata));
  }

  if (input.status === 'archived') {
    sets.push('archived_at = COALESCE(archived_at, NOW())');
  } else if (input.status === 'active') {
    sets.push('archived_at = NULL');
  }

  const res = await query(
    `UPDATE products SET ${sets.join(', ')} WHERE id = $1 RETURNING id`,
    params,
  );
  return res.rowCount > 0;
}

export async function countOrderItemsForProduct(productId) {
  const res = await query('SELECT COUNT(*)::int AS cnt FROM order_items WHERE product_id = $1', [
    productId,
  ]);
  return res.rows[0].cnt;
}

export async function archiveProduct(productId) {
  await query(
    `UPDATE products
     SET status = 'archived', is_active = FALSE, archived_at = NOW()
     WHERE id = $1`,
    [productId],
  );
}

export async function deleteProductPermanently(productId) {
  const res = await query('DELETE FROM products WHERE id = $1 RETURNING id', [productId]);
  return res.rowCount > 0;
}

export async function addProductImage(productId, image) {
  return withTransaction(async (client) => {
    const existingCount = await client.query(
      'SELECT COUNT(*)::int AS cnt FROM product_images WHERE product_id = $1',
      [productId],
    );
    const shouldBePrimary = Boolean(image.isPrimary) || existingCount.rows[0].cnt === 0;
    if (shouldBePrimary) {
      await client.query(
        'UPDATE product_images SET is_primary = FALSE WHERE product_id = $1 AND is_primary = TRUE',
        [productId],
      );
    }
    const res = await client.query(
      `INSERT INTO product_images (product_id, url, alt_text, storage_provider, storage_key, is_primary, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, product_id, url, alt_text, storage_provider, storage_key, is_primary, sort_order, created_at`,
      [
        productId,
        image.url,
        image.altText ?? null,
        image.storageProvider || 'external',
        image.storageKey ?? null,
        shouldBePrimary,
        image.sortOrder ?? 0,
      ],
    );
    return res.rows[0];
  });
}

export async function deleteProductImage(productId, imageId) {
  return withTransaction(async (client) => {
    const del = await client.query(
      `DELETE FROM product_images
       WHERE id = $1 AND product_id = $2
       RETURNING id, storage_provider, storage_key, is_primary`,
      [imageId, productId],
    );
    if (del.rowCount === 0) return null;

    if (del.rows[0].is_primary) {
      await client.query(
        `UPDATE product_images
         SET is_primary = TRUE
         WHERE id = (
           SELECT id FROM product_images WHERE product_id = $1 ORDER BY sort_order ASC, created_at ASC LIMIT 1
         )`,
        [productId],
      );
    }
    return del.rows[0];
  });
}

export async function createVariantForProduct(productId, variant, actorUserId) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO product_variants (product_id, sku, title, attributes, price_paise, compare_at_price_paise, is_active)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
       RETURNING *`,
      [
        productId,
        variant.sku,
        variant.title,
        JSON.stringify(variant.attributes || {}),
        variant.pricePaise,
        variant.compareAtPricePaise ?? null,
        variant.isActive ?? true,
      ],
    );
    const created = res.rows[0];
    const invRes = await client.query(
      `INSERT INTO inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
       VALUES ($1, $2, $3, 0, $4)
       RETURNING id`,
      [productId, created.id, variant.initialStock ?? 0, variant.lowStockThreshold ?? 5],
    );
    if ((variant.initialStock ?? 0) > 0) {
      await client.query(
        `INSERT INTO inventory_movements (inventory_id, product_id, variant_id, delta_on_hand, delta_reserved, reason, actor_user_id)
         VALUES ($1, $2, $3, $4, 0, 'initial_stock', $5)`,
        [invRes.rows[0].id, productId, created.id, variant.initialStock, actorUserId],
      );
    }
    return created;
  });
}

export async function updateVariantForProduct(productId, variantId, input) {
  const fieldMap = {
    sku: 'sku',
    title: 'title',
    pricePaise: 'price_paise',
    compareAtPricePaise: 'compare_at_price_paise',
    isActive: 'is_active',
  };
  const sets = [];
  const params = [variantId, productId];
  let idx = 3;
  for (const [k, col] of Object.entries(fieldMap)) {
    if (input[k] !== undefined) {
      sets.push(`${col} = $${idx++}`);
      params.push(input[k]);
    }
  }
  if (input.attributes !== undefined) {
    sets.push(`attributes = $${idx++}::jsonb`);
    params.push(JSON.stringify(input.attributes));
  }
  const res = await query(
    `UPDATE product_variants SET ${sets.join(', ')} WHERE id = $1 AND product_id = $2 RETURNING *`,
    params,
  );
  return res.rows[0] || null;
}

export async function deleteVariantForProduct(productId, variantId) {
  const orderRefs = await query(
    'SELECT COUNT(*)::int AS cnt FROM order_items WHERE variant_id = $1',
    [variantId],
  );
  if (orderRefs.rows[0].cnt > 0) {
    const archived = await query(
      'UPDATE product_variants SET is_active = FALSE WHERE id = $1 AND product_id = $2 RETURNING *',
      [variantId, productId],
    );
    return archived.rowCount > 0 ? { action: 'archived', variant: archived.rows[0] } : null;
  }
  const res = await query(
    'DELETE FROM product_variants WHERE id = $1 AND product_id = $2 RETURNING *',
    [variantId, productId],
  );
  return res.rowCount > 0 ? { action: 'deleted', variant: res.rows[0] } : null;
}
