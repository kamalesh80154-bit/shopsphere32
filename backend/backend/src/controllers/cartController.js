import { getConfig } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import * as cartService from "../services/cartService.js";

function extractCartIdentity(req) {
  return {
    userId: req.user?.id || null,
    guestToken:
      (typeof req.headers["x-cart-token"] === "string" && req.headers["x-cart-token"].trim()) ||
      req.cookies?.guest_cart_token ||
      null,
  };
}

function attachGuestCartCookie(res, guestToken) {
  if (!guestToken) return;
  const config = getConfig();
  res.cookie("guest_cart_token", guestToken, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export const getCart = asyncHandler(async (req, res) => {
  const shippingMethod = req.query.shippingMethod === "express" ? "express" : "standard";
  const result = await cartService.getCart(extractCartIdentity(req), { shippingMethod });
  return sendSuccess(res, {
    message: "Cart retrieved successfully",
    data: result.cart,
  });
});

export const addItem = asyncHandler(async (req, res) => {
  const result = await cartService.addItemToCart(extractCartIdentity(req), req.validated.body);
  attachGuestCartCookie(res, result.issuedGuestToken);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Item added to cart",
    data: {
      ...result.cart,
      ...(result.issuedGuestToken ? { guestCartToken: result.issuedGuestToken } : {}),
    },
  });
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateCartItemQty(
    extractCartIdentity(req),
    req.validated.params.itemId,
    req.validated.body.quantity
  );
  return sendSuccess(res, {
    message: "Cart item updated",
    data: cart,
  });
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCartItem(
    extractCartIdentity(req),
    req.validated.params.itemId
  );
  return sendSuccess(res, {
    message: "Item removed from cart",
    data: cart,
  });
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(extractCartIdentity(req));
  return sendSuccess(res, {
    message: "Cart cleared",
    data: cart,
  });
});

export const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await cartService.applyCouponToCart(
    extractCartIdentity(req),
    req.validated.body.code
  );
  return sendSuccess(res, {
    message: "Coupon applied to cart",
    data: cart,
  });
});

export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCouponFromCart(extractCartIdentity(req));
  return sendSuccess(res, {
    message: "Coupon removed from cart",
    data: cart,
  });
});

export const mergeCart = asyncHandler(async (req, res) => {
  const guestToken =
    req.validated?.body?.guestCartToken ||
    req.headers["x-cart-token"] ||
    req.cookies?.guest_cart_token ||
    null;
  const result = await cartService.mergeGuestCart(req.user.id, guestToken);
  res.clearCookie("guest_cart_token", { path: "/" });
  return sendSuccess(res, {
    message: "Cart merged successfully",
    data: result.cart,
  });
});
