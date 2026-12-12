import { query } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import * as customerRepo from "../repositories/customerRepository.js";

export async function getAddresses(userId) {
  return customerRepo.listUserAddresses(userId);
}

export async function addAddress(userId, input) {
  return customerRepo.createAddress(userId, input);
}

export async function editAddress(userId, addressId, input) {
  const updated = await customerRepo.updateAddress(userId, addressId, input);
  if (!updated) {
    throw AppError.notFound("Address not found", "ADDRESS_NOT_FOUND");
  }
  return updated;
}

export async function makeDefaultAddress(userId, addressId) {
  const updated = await customerRepo.setDefaultAddress(userId, addressId);
  if (!updated) {
    throw AppError.notFound("Address not found", "ADDRESS_NOT_FOUND");
  }
  return updated;
}

export async function removeAddress(userId, addressId) {
  const deleted = await customerRepo.deleteAddress(userId, addressId);
  if (!deleted) {
    throw AppError.notFound("Address not found", "ADDRESS_NOT_FOUND");
  }
  return deleted;
}

export async function getWishlist(userId) {
  return customerRepo.listWishlist(userId);
}

export async function addToWishlist(userId, { productId, variantId = null }) {
  const prod = await query(
    "SELECT id, is_active, status FROM products WHERE id = $1",
    [productId]
  );
  if (prod.rowCount === 0 || !prod.rows[0].is_active || prod.rows[0].status !== "active") {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  if (variantId) {
    const varRes = await query(
      "SELECT id FROM product_variants WHERE id = $1 AND product_id = $2 AND is_active = TRUE",
      [variantId, productId]
    );
    if (varRes.rowCount === 0) {
      throw AppError.notFound("Product variant not found", "VARIANT_NOT_FOUND");
    }
  }

  const { inserted } = await customerRepo.addWishlistItem(userId, productId, variantId);
  const wishlist = await customerRepo.listWishlist(userId);
  return { added: inserted, items: wishlist };
}

export async function removeFromWishlist(userId, productId, variantId = null) {
  const removed = await customerRepo.removeWishlistItem(userId, productId, variantId);
  if (!removed) {
    throw AppError.notFound("Wishlist item not found", "WISHLIST_ITEM_NOT_FOUND");
  }
  return { removed: true };
}

export async function getNotifications(userId, { page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  return customerRepo.listUserNotifications(userId, { limit, offset });
}

export async function readNotification(userId, id) {
  const updated = await customerRepo.markNotificationRead(userId, id);
  if (!updated) {
    throw AppError.notFound("Notification not found", "NOTIFICATION_NOT_FOUND");
  }
  return updated;
}

export async function readAllNotifications(userId) {
  const updatedCount = await customerRepo.markAllNotificationsRead(userId);
  return { updatedCount };
}

export async function updateNotificationPreferences(userId, prefs) {
  return customerRepo.updateNotificationPreferences(userId, prefs);
}
