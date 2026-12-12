import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPagination, sendSuccess } from "../utils/apiResponse.js";
import * as authService from "../services/authService.js";
import * as customerService from "../services/customerService.js";

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getCurrentUser(req.user.id);
  return sendSuccess(res, {
    message: "Customer profile retrieved successfully",
    data: profile,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const profile = await authService.updateCurrentUser(req.user.id, req.validated.body);
  return sendSuccess(res, {
    message: "Customer profile updated successfully",
    data: profile,
  });
});

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await customerService.getAddresses(req.user.id);
  return sendSuccess(res, {
    message: "Saved addresses retrieved successfully",
    data: addresses,
  });
});

export const createAddress = asyncHandler(async (req, res) => {
  const address = await customerService.addAddress(req.user.id, req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Address added successfully",
    data: address,
  });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const address = await customerService.editAddress(
    req.user.id,
    req.validated.params.addressId,
    req.validated.body
  );
  return sendSuccess(res, {
    message: "Address updated successfully",
    data: address,
  });
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = await customerService.makeDefaultAddress(
    req.user.id,
    req.validated.params.addressId
  );
  return sendSuccess(res, {
    message: "Default address updated successfully",
    data: address,
  });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  await customerService.removeAddress(req.user.id, req.validated.params.addressId);
  return sendSuccess(res, {
    message: "Address deleted successfully",
    data: null,
  });
});

export const getWishlist = asyncHandler(async (req, res) => {
  const items = await customerService.getWishlist(req.user.id);
  return sendSuccess(res, {
    message: "Wishlist retrieved successfully",
    data: items,
  });
});

export const addToWishlist = asyncHandler(async (req, res) => {
  const result = await customerService.addToWishlist(req.user.id, req.validated.body);
  return sendSuccess(res, {
    statusCode: result.added ? 201 : 200,
    message: result.added ? "Product added to wishlist" : "Product already in wishlist",
    data: result.items,
  });
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const variantId = typeof req.query.variantId === "string" ? req.query.variantId : null;
  await customerService.removeFromWishlist(req.user.id, req.validated.params.productId, variantId);
  return sendSuccess(res, {
    message: "Product removed from wishlist",
    data: null,
  });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const result = await customerService.getNotifications(req.user.id, { page, limit });
  return sendSuccess(res, {
    message: "Notifications retrieved successfully",
    data: {
      items: result.items,
      unreadCount: result.unreadCount,
    },
    pagination: buildPagination(page, limit, result.total),
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await customerService.readNotification(req.user.id, req.validated.params.id);
  return sendSuccess(res, {
    message: "Notification marked as read",
    data: notification,
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await customerService.readAllNotifications(req.user.id);
  return sendSuccess(res, {
    message: "All notifications marked as read",
    data: result,
  });
});

export const updateNotificationPreferences = asyncHandler(async (req, res) => {
  const prefs = await customerService.updateNotificationPreferences(
    req.user.id,
    req.validated.body
  );
  return sendSuccess(res, {
    message: "Notification preferences updated",
    data: prefs,
  });
});
