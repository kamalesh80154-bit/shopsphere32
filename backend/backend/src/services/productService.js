import { AppError } from "../utils/AppError.js";
import { publicCache } from "../utils/cache.js";
import { toPaise } from "../utils/money.js";
import { recordAuditLog } from "./auditService.js";
import { saveProductImage, deleteStoredFile } from "./storageService.js";
import * as categoryRepo from "../repositories/categoryRepository.js";
import * as productRepo from "../repositories/productRepository.js";
import { normalizePriceFields } from "../validators/productValidator.js";

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function invalidateProductCaches() {
  publicCache.invalidatePrefix("products:");
  publicCache.invalidatePrefix("categories:");
}

export async function listProducts(queryParams, requesterRole = null) {
  const isStaffOrAdmin = requesterRole === "admin" || requesterRole === "staff";
  const includeNonActive = isStaffOrAdmin && queryParams.status !== undefined;

  const filters = { ...queryParams };
  if (filters.minPricePaise === undefined && filters.minPrice !== undefined) {
    filters.minPricePaise = toPaise(filters.minPrice);
  }
  if (filters.maxPricePaise === undefined && filters.maxPrice !== undefined) {
    filters.maxPricePaise = toPaise(filters.maxPrice);
  }

  const cacheKey = `products:${JSON.stringify({ filters, includeNonActive })}`;
  if (!includeNonActive) {
    const cached = publicCache.get(cacheKey);
    if (cached) return cached;
  }

  const result = await productRepo.listProducts(filters, { includeNonActive });
  if (!includeNonActive) {
    publicCache.set(cacheKey, result, 20000);
  }
  return result;
}

export async function getFeaturedProducts(limit = 8) {
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 8));
  return listProducts({
    page: 1,
    limit: safeLimit,
    featured: true,
    inStock: true,
    sort: "featured",
  });
}

export async function getProductByIdOrSlug(idOrSlug, requesterRole = null) {
  const includeNonActive = requesterRole === "admin" || requesterRole === "staff";
  const product = await productRepo.findProductDetail(idOrSlug, { includeNonActive });
  if (!product) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }
  return product;
}

export async function getRelatedProducts(idOrSlug, limit = 4) {
  const product = await productRepo.findProductDetail(idOrSlug, { includeNonActive: false });
  if (!product) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }
  return productRepo.findRelatedProducts(product.id, product.categoryId, Math.min(12, Math.max(1, limit)));
}

export async function createProduct(rawInput, actor, reqMeta) {
  const input = normalizePriceFields(rawInput);
  const category = await categoryRepo.findCategoryById(input.categoryId);
  if (!category) {
    throw AppError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  const slug = input.slug || slugify(input.name);
  const variants = input.variants?.map((v) => normalizePriceFields(v));

  const productId = await productRepo.createProductWithRelations(
    { ...input, slug, variants },
    actor.id
  );
  const created = await productRepo.findProductDetail(productId, { includeNonActive: true });

  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.created",
    entityType: "product",
    entityId: created.id,
    afterState: { name: created.name, sku: created.sku, pricePaise: created.pricePaise },
    ...reqMeta,
  });

  return created;
}

export async function updateProduct(id, rawInput, actor, reqMeta) {
  const existing = await productRepo.findProductDetail(id, { includeNonActive: true });
  if (!existing) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const input = normalizePriceFields(rawInput);
  if (input.categoryId) {
    const category = await categoryRepo.findCategoryById(input.categoryId);
    if (!category) {
      throw AppError.notFound("Category not found", "CATEGORY_NOT_FOUND");
    }
  }

  await productRepo.updateProductFields(id, input);
  const updated = await productRepo.findProductDetail(id, { includeNonActive: true });

  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.updated",
    entityType: "product",
    entityId: id,
    beforeState: { name: existing.name, pricePaise: existing.pricePaise, status: existing.status },
    afterState: { name: updated.name, pricePaise: updated.pricePaise, status: updated.status },
    ...reqMeta,
  });

  return updated;
}

export async function removeProduct(id, { archive = false } = {}, actor, reqMeta) {
  const existing = await productRepo.findProductDetail(id, { includeNonActive: true });
  if (!existing) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const orderCount = await productRepo.countOrderItemsForProduct(id);
  let action = "deleted";

  if (archive || orderCount > 0) {
    await productRepo.archiveProduct(id);
    action = "archived";
  } else {
    for (const img of existing.images || []) {
      await deleteStoredFile(img);
    }
    await productRepo.deleteProductPermanently(id);
  }

  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: `product.${action}`,
    entityType: "product",
    entityId: id,
    beforeState: { name: existing.name, sku: existing.sku, status: existing.status },
    ...reqMeta,
  });

  return { action, id };
}

export async function addProductImage(productId, { fileInfo, body }, actor, reqMeta) {
  const existing = await productRepo.findProductDetail(productId, { includeNonActive: true });
  if (!existing) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  let imagePayload;
  if (fileInfo) {
    const stored = await saveProductImage({
      buffer: fileInfo.buffer,
      extension: fileInfo.extension,
      mimeType: fileInfo.mimeType,
      folder: "products",
    });
    imagePayload = {
      url: stored.url,
      altText: body.altText || existing.name,
      storageProvider: stored.storageProvider,
      storageKey: stored.storageKey,
      isPrimary: body.isPrimary ?? false,
      sortOrder: body.sortOrder ?? 0,
    };
  } else if (body.url) {
    imagePayload = {
      url: body.url,
      altText: body.altText || existing.name,
      storageProvider: "external",
      storageKey: null,
      isPrimary: body.isPrimary ?? false,
      sortOrder: body.sortOrder ?? 0,
    };
  } else {
    throw AppError.badRequest("Provide either an image file upload or a valid image url", "IMAGE_REQUIRED");
  }

  const saved = await productRepo.addProductImage(productId, imagePayload);
  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.image_added",
    entityType: "product_image",
    entityId: saved.id,
    afterState: saved,
    ...reqMeta,
  });

  return saved;
}

export async function removeProductImage(productId, imageId, actor, reqMeta) {
  const deleted = await productRepo.deleteProductImage(productId, imageId);
  if (!deleted) {
    throw AppError.notFound("Product image not found", "IMAGE_NOT_FOUND");
  }
  await deleteStoredFile({
    storageProvider: deleted.storage_provider,
    storageKey: deleted.storage_key,
  });
  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.image_deleted",
    entityType: "product_image",
    entityId: imageId,
    ...reqMeta,
  });
  return { id: imageId };
}

export async function createVariant(productId, rawInput, actor, reqMeta) {
  const existing = await productRepo.findProductDetail(productId, { includeNonActive: true });
  if (!existing) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }
  const input = normalizePriceFields(rawInput);
  const variant = await productRepo.createVariantForProduct(productId, input, actor.id);
  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.variant_created",
    entityType: "product_variant",
    entityId: variant.id,
    afterState: variant,
    ...reqMeta,
  });
  return variant;
}

export async function updateVariant(productId, variantId, rawInput, actor, reqMeta) {
  const input = normalizePriceFields(rawInput);
  const updated = await productRepo.updateVariantForProduct(productId, variantId, input);
  if (!updated) {
    throw AppError.notFound("Product variant not found", "VARIANT_NOT_FOUND");
  }
  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "product.variant_updated",
    entityType: "product_variant",
    entityId: variantId,
    afterState: updated,
    ...reqMeta,
  });
  return updated;
}

export async function removeVariant(productId, variantId, actor, reqMeta) {
  const result = await productRepo.deleteVariantForProduct(productId, variantId);
  if (!result) {
    throw AppError.notFound("Product variant not found", "VARIANT_NOT_FOUND");
  }
  invalidateProductCaches();
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: `product.variant_${result.action}`,
    entityType: "product_variant",
    entityId: variantId,
    ...reqMeta,
  });
  return result;
}
