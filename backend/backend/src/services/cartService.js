import { query } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import { generateRandomToken, hashToken } from "../utils/crypto.js";
import { toRupees } from "../utils/money.js";
import { computeOrderPricing } from "./pricingService.js";
import { validateAndCalculateCoupon } from "./couponService.js";
import * as cartRepo from "../repositories/cartRepository.js";

async function resolveOrCreateCart({ userId = null, guestToken = null }, { createIfMissing = false } = {}) {
  if (userId) {
    let cart = await cartRepo.findActiveCartByUserId(userId);
    if (!cart && createIfMissing) {
      cart = await cartRepo.createCart({ userId });
    }
    return { cart, issuedGuestToken: null };
  }

  let effectiveGuestToken = guestToken;
  if (effectiveGuestToken) {
    const cart = await cartRepo.findActiveCartByGuestHash(hashToken(effectiveGuestToken));
    if (cart) {
      return { cart, issuedGuestToken: null };
    }
    if (!createIfMissing) {
      return { cart: null, issuedGuestToken: null };
    }
    const created = await cartRepo.createCart({ guestTokenHash: hashToken(effectiveGuestToken) });
    return { cart: created, issuedGuestToken: effectiveGuestToken };
  }

  if (!createIfMissing) {
    return { cart: null, issuedGuestToken: null };
  }

  effectiveGuestToken = generateRandomToken(24);
  const created = await cartRepo.createCart({ guestTokenHash: hashToken(effectiveGuestToken) });
  return { cart: created, issuedGuestToken: effectiveGuestToken };
}

async function formatCartResponse(cart, { userId = null, shippingMethod = "standard" } = {}) {
  if (!cart) {
    const emptyPricing = computeOrderPricing({ items: [], discountPaise: 0, shippingMethod });
    return {
      id: null,
      items: [],
      itemCount: 0,
      coupon: null,
      couponWarning: null,
      hasAvailabilityIssues: false,
      ...emptyPricing,
    };
  }

  const rawRows = await cartRepo.getCartItemsDetailed(cart.id);
  let hasAvailabilityIssues = false;

  const normalizedItems = rawRows.map((row) => {
    const unitPricePaise = Number(row.variant_price_paise ?? row.product_price_paise);
    const availableStock = Math.max(0, Number(row.available_stock));
    const productActive = row.product_is_active && row.product_status === "active";
    const variantActive = row.variant_id ? Boolean(row.variant_is_active) : true;
    const isAvailable = productActive && variantActive && availableStock >= row.quantity;
    if (!isAvailable) {
      hasAvailabilityIssues = true;
    }

    let availabilityMessage = null;
    if (!productActive || !variantActive) {
      availabilityMessage = "Product or variant is no longer available";
    } else if (availableStock === 0) {
      availabilityMessage = "Out of stock";
    } else if (availableStock < row.quantity) {
      availabilityMessage = `Only ${availableStock} unit(s) left in stock`;
    }

    return {
      id: row.id,
      productId: row.product_id,
      variantId: row.variant_id,
      productName: row.product_name,
      productSlug: row.product_slug,
      variantTitle: row.variant_title,
      sku: row.variant_sku || row.product_sku,
      imageUrl: row.image_url,
      unitPricePaise,
      unitPrice: toRupees(unitPricePaise),
      taxRateBps: Number(row.tax_rate_bps),
      quantity: row.quantity,
      availableStock,
      isAvailable,
      availabilityMessage,
    };
  });

  const preliminarySubtotal = normalizedItems.reduce(
    (sum, item) => sum + item.unitPricePaise * item.quantity,
    0
  );

  let appliedCoupon = null;
  let discountPaise = 0;
  let couponWarning = null;

  if (cart.coupon_id && normalizedItems.length > 0) {
    try {
      const validatedCoupon = await validateAndCalculateCoupon({
        couponId: cart.coupon_id,
        subtotalPaise: preliminarySubtotal,
        userId,
      });
      appliedCoupon = validatedCoupon.coupon;
      discountPaise = validatedCoupon.discountPaise;
    } catch (err) {
      couponWarning = err.message;
    }
  }

  const pricing = computeOrderPricing({
    items: normalizedItems,
    discountPaise,
    shippingMethod,
  });

  return {
    id: cart.id,
    items: pricing.items,
    itemCount: normalizedItems.reduce((sum, item) => sum + item.quantity, 0),
    coupon: appliedCoupon,
    couponWarning,
    hasAvailabilityIssues,
    currency: pricing.currency,
    subtotalPaise: pricing.subtotalPaise,
    subtotal: pricing.subtotal,
    discountPaise: pricing.discountPaise,
    discount: pricing.discount,
    shippingPaise: pricing.shippingPaise,
    shipping: pricing.shipping,
    taxPaise: pricing.taxPaise,
    tax: pricing.tax,
    totalPaise: pricing.totalPaise,
    total: pricing.total,
    shippingQuote: pricing.shippingQuote,
  };
}

async function validateProductAndVariantForCart(productId, variantId = null) {
  const prodRes = await query(
    "SELECT id, name, is_active, status FROM products WHERE id = $1",
    [productId]
  );
  if (prodRes.rowCount === 0 || !prodRes.rows[0].is_active || prodRes.rows[0].status !== "active") {
    throw AppError.notFound("Product is unavailable or does not exist", "PRODUCT_UNAVAILABLE");
  }

  const activeVariantsRes = await query(
    "SELECT id FROM product_variants WHERE product_id = $1 AND is_active = TRUE",
    [productId]
  );

  if (activeVariantsRes.rowCount > 0) {
    if (!variantId) {
      throw AppError.badRequest("Please select a product variant before adding to cart", "VARIANT_REQUIRED");
    }
    const matching = activeVariantsRes.rows.find((v) => v.id === variantId);
    if (!matching) {
      throw AppError.notFound("Selected product variant is unavailable", "VARIANT_UNAVAILABLE");
    }
  } else if (variantId) {
    throw AppError.notFound("Variant does not exist for this product", "VARIANT_NOT_FOUND");
  }

  const invRes = variantId
    ? await query(
        "SELECT (quantity_on_hand - quantity_reserved)::int AS available FROM inventory WHERE product_id = $1 AND variant_id = $2",
        [productId, variantId]
      )
    : await query(
        "SELECT (quantity_on_hand - quantity_reserved)::int AS available FROM inventory WHERE product_id = $1 AND variant_id IS NULL",
        [productId]
      );

  const available = Math.max(0, Number(invRes.rows[0]?.available ?? 0));
  return { product: prodRes.rows[0], available };
}

export async function getCart(identity, { shippingMethod = "standard" } = {}) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  return {
    cart: await formatCartResponse(cart, { userId: identity.userId, shippingMethod }),
    issuedGuestToken: null,
  };
}

export async function addItemToCart(identity, { productId, variantId = null, quantity }) {
  const { available } = await validateProductAndVariantForCart(productId, variantId);
  const { cart, issuedGuestToken } = await resolveOrCreateCart(identity, { createIfMissing: true });

  const existing = await cartRepo.findExistingCartLine(cart.id, productId, variantId);
  const targetQty = (existing?.quantity || 0) + quantity;

  if (targetQty > 100) {
    throw AppError.badRequest("Maximum 100 units per line item", "MAX_QUANTITY_EXCEEDED");
  }
  if (available < targetQty) {
    throw AppError.conflict(
      `Only ${available} unit(s) available in stock`,
      "INSUFFICIENT_STOCK",
      { available }
    );
  }

  await cartRepo.upsertCartItem(cart.id, productId, variantId, targetQty);
  const formatted = await formatCartResponse(cart, { userId: identity.userId });
  return { cart: formatted, issuedGuestToken };
}

export async function updateCartItemQty(identity, itemId, quantity) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  if (!cart) {
    throw AppError.notFound("Shopping cart not found", "CART_NOT_FOUND");
  }

  const item = await cartRepo.findCartItemById(cart.id, itemId);
  if (!item) {
    throw AppError.notFound("Cart item not found", "CART_ITEM_NOT_FOUND");
  }

  const { available } = await validateProductAndVariantForCart(item.product_id, item.variant_id);
  if (available < quantity) {
    throw AppError.conflict(
      `Only ${available} unit(s) available in stock`,
      "INSUFFICIENT_STOCK",
      { available }
    );
  }

  await cartRepo.updateCartItemQuantity(cart.id, itemId, quantity);
  return formatCartResponse(cart, { userId: identity.userId });
}

export async function removeCartItem(identity, itemId) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  if (!cart) {
    throw AppError.notFound("Shopping cart not found", "CART_NOT_FOUND");
  }
  const removed = await cartRepo.removeCartItem(cart.id, itemId);
  if (!removed) {
    throw AppError.notFound("Cart item not found", "CART_ITEM_NOT_FOUND");
  }
  return formatCartResponse(cart, { userId: identity.userId });
}

export async function clearCart(identity) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  if (cart) {
    await cartRepo.clearCartItems(cart.id);
    cart.coupon_id = null;
  }
  return formatCartResponse(cart, { userId: identity.userId });
}

export async function applyCouponToCart(identity, code) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  if (!cart) {
    throw AppError.badRequest("Cannot apply coupon to an empty cart", "CART_EMPTY");
  }
  const current = await formatCartResponse(cart, { userId: identity.userId });
  if (current.items.length === 0) {
    throw AppError.badRequest("Cannot apply coupon to an empty cart", "CART_EMPTY");
  }

  const validation = await validateAndCalculateCoupon({
    code,
    subtotalPaise: current.subtotalPaise,
    userId: identity.userId,
  });

  await cartRepo.setCartCoupon(cart.id, validation.coupon.id);
  cart.coupon_id = validation.coupon.id;
  return formatCartResponse(cart, { userId: identity.userId });
}

export async function removeCouponFromCart(identity) {
  const { cart } = await resolveOrCreateCart(identity, { createIfMissing: false });
  if (cart) {
    await cartRepo.setCartCoupon(cart.id, null);
    cart.coupon_id = null;
  }
  return formatCartResponse(cart, { userId: identity.userId });
}

export async function mergeGuestCart(userId, guestToken) {
  if (!guestToken) {
    return getCart({ userId });
  }
  await cartRepo.mergeGuestCartIntoUserCart(userId, hashToken(guestToken));
  return getCart({ userId });
}
