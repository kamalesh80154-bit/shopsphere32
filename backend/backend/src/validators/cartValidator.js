import { z } from "zod";

export const cartItemIdParamSchema = z.object({
  itemId: z.string().uuid("Valid cart item ID is required"),
});

export const addCartItemSchema = z
  .object({
    productId: z.string().uuid("Valid productId is required"),
    variantId: z.string().uuid("Valid variantId is required").optional().nullable(),
    quantity: z.coerce.number().int().min(1).max(100).default(1),
  })
  .strict();

export const updateCartItemSchema = z
  .object({
    quantity: z.coerce.number().int().min(1).max(100),
  })
  .strict();

export const applyCartCouponSchema = z
  .object({
    code: z.string().trim().min(2).max(50).toUpperCase(),
  })
  .strict();

export const mergeCartSchema = z
  .object({
    guestCartToken: z.string().trim().min(16).optional(),
  })
  .strict();
