import { AppError } from "../utils/AppError.js";
import { publicCache } from "../utils/cache.js";
import { recordAuditLog } from "./auditService.js";
import * as categoryRepo from "../repositories/categoryRepository.js";

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function listCategories(options, requesterRole = null) {
  const isStaffOrAdmin = requesterRole === "admin" || requesterRole === "staff";
  const includeInactive = isStaffOrAdmin ? Boolean(options.includeInactive) : false;

  const cacheKey = `categories:${JSON.stringify({ ...options, includeInactive })}`;
  if (!includeInactive) {
    const cached = publicCache.get(cacheKey);
    if (cached) return cached;
  }

  const result = await categoryRepo.listCategories({ ...options, includeInactive });
  if (!includeInactive) {
    publicCache.set(cacheKey, result, 30000);
  }
  return result;
}

export async function getCategory(idOrSlug, requesterRole = null) {
  const includeInactive = requesterRole === "admin" || requesterRole === "staff";
  const category = await categoryRepo.findCategoryByIdOrSlug(idOrSlug, { includeInactive });
  if (!category) {
    throw AppError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }
  return category;
}

export async function createCategory(input, actor, reqMeta) {
  const slug = input.slug || slugify(input.name);
  if (input.parentId) {
    const parent = await categoryRepo.findCategoryById(input.parentId);
    if (!parent) {
      throw AppError.notFound("Parent category not found", "PARENT_CATEGORY_NOT_FOUND");
    }
  }
  const created = await categoryRepo.createCategory({ ...input, slug });
  publicCache.invalidatePrefix("categories:");
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "category.created",
    entityType: "category",
    entityId: created.id,
    afterState: created,
    ...reqMeta,
  });
  return created;
}

export async function updateCategory(id, input, actor, reqMeta) {
  const existing = await categoryRepo.findCategoryById(id);
  if (!existing) {
    throw AppError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  if (input.parentId) {
    if (input.parentId === id) {
      throw AppError.badRequest("A category cannot be its own parent", "INVALID_PARENT_CATEGORY");
    }
    const parent = await categoryRepo.findCategoryById(input.parentId);
    if (!parent) {
      throw AppError.notFound("Parent category not found", "PARENT_CATEGORY_NOT_FOUND");
    }
  }

  const updated = await categoryRepo.updateCategory(id, input);
  publicCache.invalidatePrefix("categories:");
  publicCache.invalidatePrefix("products:");
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "category.updated",
    entityType: "category",
    entityId: id,
    beforeState: existing,
    afterState: updated,
    ...reqMeta,
  });
  return updated;
}

export async function removeCategory(id, { reassignTo, archive }, actor, reqMeta) {
  const existing = await categoryRepo.findCategoryById(id);
  if (!existing) {
    throw AppError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  if (existing.productCount > 0) {
    if (archive) {
      const archived = await categoryRepo.archiveCategory(id);
      publicCache.invalidatePrefix("categories:");
      await recordAuditLog({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "category.archived",
        entityType: "category",
        entityId: id,
        beforeState: existing,
        afterState: archived,
        ...reqMeta,
      });
      return { action: "archived", category: archived };
    }

    if (!reassignTo) {
      throw AppError.conflict(
        `Category still contains ${existing.productCount} product(s). Pass ?reassignTo=<categoryId> or ?archive=true.`,
        "CATEGORY_HAS_PRODUCTS"
      );
    }

    if (reassignTo === id) {
      throw AppError.badRequest("Cannot reassign products to the category being deleted", "INVALID_REASSIGN_CATEGORY");
    }
    const target = await categoryRepo.findCategoryById(reassignTo);
    if (!target || !target.isActive) {
      throw AppError.notFound("Target reassignment category not found or inactive", "TARGET_CATEGORY_NOT_FOUND");
    }

    const deleted = await categoryRepo.deleteCategoryWithReassign(id, reassignTo);
    publicCache.invalidatePrefix("categories:");
    publicCache.invalidatePrefix("products:");
    await recordAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "category.deleted_with_reassign",
      entityType: "category",
      entityId: id,
      beforeState: existing,
      afterState: { reassignedTo: reassignTo },
      ...reqMeta,
    });
    return { action: "deleted", category: deleted };
  }

  const deleted = await categoryRepo.deleteCategoryWithReassign(id, null);
  publicCache.invalidatePrefix("categories:");
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "category.deleted",
    entityType: "category",
    entityId: id,
    beforeState: existing,
    ...reqMeta,
  });
  return { action: "deleted", category: deleted };
}
