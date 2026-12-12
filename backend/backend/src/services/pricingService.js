import { calculateBps, toRupees } from "../utils/money.js";
import { calculateShippingQuote } from "./shippingService.js";

export function computeOrderPricing({
  items,
  discountPaise = 0,
  shippingMethod = "standard",
  postalCode = null,
  country = "IN",
}) {
  let subtotalPaise = 0;
  const lineSubtotals = items.map((item) => {
    const lineSubtotal = Number(item.unitPricePaise) * Number(item.quantity);
    subtotalPaise += lineSubtotal;
    return lineSubtotal;
  });

  const safeDiscountPaise = Math.max(0, Math.min(Number(discountPaise || 0), subtotalPaise));

  // Allocate coupon discount proportionally across line items so item-level taxes stay exact
  let allocatedDiscount = 0;
  const lineDiscounts = lineSubtotals.map((lineSub, idx) => {
    if (safeDiscountPaise === 0 || subtotalPaise === 0) return 0;
    if (idx === lineSubtotals.length - 1) {
      return safeDiscountPaise - allocatedDiscount;
    }
    const share = Math.floor((safeDiscountPaise * lineSub) / subtotalPaise);
    allocatedDiscount += share;
    return share;
  });

  let taxPaise = 0;
  const pricedItems = items.map((item, idx) => {
    const lineSubtotalPaise = lineSubtotals[idx];
    const lineDiscountPaise = lineDiscounts[idx];
    const taxableBasePaise = Math.max(0, lineSubtotalPaise - lineDiscountPaise);
    const itemTaxPaise = calculateBps(taxableBasePaise, item.taxRateBps || 0);
    taxPaise += itemTaxPaise;
    return {
      ...item,
      lineSubtotalPaise,
      lineSubtotal: toRupees(lineSubtotalPaise),
      lineDiscountPaise,
      taxPaise: itemTaxPaise,
      lineTotalPaise: taxableBasePaise + itemTaxPaise,
    };
  });

  const shippingQuote = calculateShippingQuote({
    subtotalPaise: Math.max(0, subtotalPaise - safeDiscountPaise),
    shippingMethod,
    postalCode,
    country,
  });

  const shippingPaise = shippingQuote.shippingPaise;
  const totalPaise = Math.max(0, subtotalPaise - safeDiscountPaise + shippingPaise + taxPaise);

  return {
    currency: "INR",
    items: pricedItems,
    subtotalPaise,
    subtotal: toRupees(subtotalPaise),
    discountPaise: safeDiscountPaise,
    discount: toRupees(safeDiscountPaise),
    shippingPaise,
    shipping: toRupees(shippingPaise),
    taxPaise,
    tax: toRupees(taxPaise),
    totalPaise,
    total: toRupees(totalPaise),
    shippingQuote,
  };
}
