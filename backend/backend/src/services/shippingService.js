import { getConfig } from "../config/env.js";
import { toRupees } from "../utils/money.js";

const EXPRESS_RATE_PAISE = 14900;

export function calculateShippingQuote({
  subtotalPaise = 0,
  shippingMethod = "standard",
  postalCode = null,
  country = "IN",
}) {
  const config = getConfig();
  const method = shippingMethod === "express" ? "express" : "standard";

  if (subtotalPaise <= 0) {
    return {
      shippingMethod: method,
      shippingPaise: 0,
      shipping: 0,
      freeShippingThresholdPaise: config.commerce.shippingFreeThresholdPaise,
      isFreeShipping: true,
      estimatedDeliveryDays: method === "express" ? { min: 1, max: 2 } : { min: 4, max: 6 },
      estimatedDeliveryAt: null,
      serviceable: true,
    };
  }

  let shippingPaise = 0;
  if (method === "express") {
    shippingPaise = EXPRESS_RATE_PAISE;
  } else {
    shippingPaise =
      subtotalPaise >= config.commerce.shippingFreeThresholdPaise
        ? 0
        : config.commerce.shippingFlatRatePaise;
  }

  const days = method === "express" ? { min: 1, max: 2 } : { min: 4, max: 6 };
  const estimatedDate = new Date(Date.now() + days.max * 24 * 60 * 60 * 1000);

  return {
    shippingMethod: method,
    shippingPaise,
    shipping: toRupees(shippingPaise),
    freeShippingThresholdPaise: config.commerce.shippingFreeThresholdPaise,
    isFreeShipping: shippingPaise === 0,
    postalCode,
    country,
    estimatedDeliveryDays: days,
    estimatedDeliveryAt: estimatedDate.toISOString(),
    serviceable: true,
  };
}

export function validateDeliveryAddress(address) {
  if (!address || typeof address !== "object") {
    return { valid: false, message: "Delivery address is required" };
  }
  if (address.country === "IN" && !/^\d{6}$/.test(String(address.postalCode || "").trim())) {
    return { valid: false, message: "Indian postal PIN code must be exactly 6 digits" };
  }
  return { valid: true };
}
