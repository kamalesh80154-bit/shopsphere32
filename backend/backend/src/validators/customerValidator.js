import { z } from "zod";

export const uuidParamSchema = z.object({
  id: z.string().uuid("Valid UUID is required"),
});

export const addressIdParamSchema = z.object({
  addressId: z.string().uuid("Valid address ID is required"),
});

export const productIdParamSchema = z.object({
  productId: z.string().uuid("Valid product ID is required"),
});

export const createAddressSchema = z
  .object({
    label: z.string().trim().min(1).max(60).default("Home"),
    recipientName: z.string().trim().min(2).max(120),
    phone: z.string().trim().regex(/^[+0-9\s-]{7,20}$/, "Invalid phone number"),
    line1: z.string().trim().min(3).max(255),
    line2: z.string().trim().max(255).optional().nullable(),
    city: z.string().trim().min(2).max(120),
    state: z.string().trim().min(2).max(120),
    postalCode: z.string().trim().min(4).max(20),
    country: z.string().trim().length(2).toUpperCase().default("IN"),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const updateAddressSchema = createAddressSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one address field must be provided" }
);

export const addWishlistSchema = z
  .object({
    productId: z.string().uuid("Valid productId is required"),
    variantId: z.string().uuid("Valid variantId is required").optional().nullable(),
  })
  .strict();

export const notificationPreferencesSchema = z
  .object({
    email_orders: z.boolean().optional(),
    email_promotions: z.boolean().optional(),
    in_app: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one notification preference must be provided",
  });
