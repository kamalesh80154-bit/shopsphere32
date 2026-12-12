import { z } from "zod";
import { toPaise } from "../utils/money.js";

export const productIdParamSchema = z.object({
  id: z.string().uuid("Valid product UUID is required"),
});

export const productIdOrSlugParamSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(220),
});

export const productImageParamsSchema = z.object({
  id: z.string().uuid("Valid product UUID is required"),
  imageId: z.string().uuid("Valid image UUID is required"),
});

export const productVariantParamsSchema = z.object({
  id: z.string().uuid("Valid product UUID is required"),
  variantId: z.string().uuid("Valid variant UUID is required"),
});

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(140).optional(),
  brand: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minPricePaise: z.coerce.number().int().min(0).optional(),
  maxPricePaise: z.coerce.number().int().min(0).optional(),
  inStock: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  featured: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  status: z.enum(["active", "draft", "archived", "all"]).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "rating_desc", "featured", "name_asc"])
    .default("newest"),
});

const imageInputSchema = z.object({
  url: z.string().trim().url(),
  altText: z.string().trim().max(255).optional().nullable(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

const variantInputSchema = z
  .object({
    sku: z.string().trim().min(2).max(80),
    title: z.string().trim().min(1).max(160),
    attributes: z.record(z.string(), z.any()).default({}),
    pricePaise: z.coerce.number().int().min(0).optional(),
    price: z.coerce.number().min(0).optional(),
    compareAtPricePaise: z.coerce.number().int().min(0).optional().nullable(),
    compareAtPrice: z.coerce.number().min(0).optional().nullable(),
    initialStock: z.coerce.number().int().min(0).default(0),
    lowStockThreshold: z.coerce.number().int().min(0).default(5),
    isActive: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.pricePaise === undefined && v.price === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePaise"],
        message: "Variant pricePaise or price is required",
      });
    }
  });

const baseProductFields = {
  categoryId: z.string().uuid("Valid categoryId is required"),
  name: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(220)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  sku: z.string().trim().min(2).max(80),
  shortDescription: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(10000).optional().nullable(),
  brand: z.string().trim().max(120).optional().nullable(),
  pricePaise: z.coerce.number().int().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
  compareAtPricePaise: z.coerce.number().int().min(0).optional().nullable(),
  compareAtPrice: z.coerce.number().min(0).optional().nullable(),
  taxRateBps: z.coerce.number().int().min(0).max(5000).default(1800),
  currency: z.string().trim().length(3).toUpperCase().default("INR"),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  status: z.enum(["draft", "active", "archived"]).default("active"),
  metadata: z.record(z.string(), z.any()).default({}),
};

export const createProductSchema = z
  .object({
    ...baseProductFields,
    initialStock: z.coerce.number().int().min(0).default(0),
    lowStockThreshold: z.coerce.number().int().min(0).default(5),
    images: z.array(imageInputSchema).max(10).optional(),
    variants: z.array(variantInputSchema).max(50).optional(),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.pricePaise === undefined && p.price === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePaise"],
        message: "pricePaise or price is required",
      });
    }
  });

export const replaceProductSchema = z
  .object({
    categoryId: baseProductFields.categoryId,
    name: baseProductFields.name,
    slug: baseProductFields.slug,
    sku: baseProductFields.sku,
    shortDescription: baseProductFields.shortDescription.default(null),
    description: baseProductFields.description.default(null),
    brand: baseProductFields.brand.default(null),
    pricePaise: baseProductFields.pricePaise,
    price: baseProductFields.price,
    compareAtPricePaise: baseProductFields.compareAtPricePaise.default(null),
    compareAtPrice: baseProductFields.compareAtPrice,
    taxRateBps: baseProductFields.taxRateBps,
    currency: baseProductFields.currency,
    isFeatured: baseProductFields.isFeatured,
    isActive: baseProductFields.isActive,
    status: baseProductFields.status,
    metadata: baseProductFields.metadata,
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.pricePaise === undefined && p.price === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePaise"],
        message: "pricePaise or price is required",
      });
    }
  });

export const patchProductSchema = z
  .object({
    categoryId: baseProductFields.categoryId.optional(),
    name: baseProductFields.name.optional(),
    slug: baseProductFields.slug,
    sku: baseProductFields.sku.optional(),
    shortDescription: baseProductFields.shortDescription,
    description: baseProductFields.description,
    brand: baseProductFields.brand,
    pricePaise: baseProductFields.pricePaise,
    price: baseProductFields.price,
    compareAtPricePaise: baseProductFields.compareAtPricePaise,
    compareAtPrice: baseProductFields.compareAtPrice,
    taxRateBps: z.coerce.number().int().min(0).max(5000).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
    status: z.enum(["draft", "active", "archived"]).optional(),
    metadata: z.record(z.string(), z.any()).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one product field must be provided",
  });

export const createVariantSchema = variantInputSchema;

export const patchVariantSchema = z
  .object({
    sku: z.string().trim().min(2).max(80).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    attributes: z.record(z.string(), z.any()).optional(),
    pricePaise: z.coerce.number().int().min(0).optional(),
    price: z.coerce.number().min(0).optional(),
    compareAtPricePaise: z.coerce.number().int().min(0).optional().nullable(),
    compareAtPrice: z.coerce.number().min(0).optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one variant field must be provided",
  });

export const addImageUrlSchema = z
  .object({
    url: z.string().trim().url().optional(),
    altText: z.string().trim().max(255).optional().nullable(),
    isPrimary: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(false),
    sortOrder: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export function normalizePriceFields(obj) {
  const out = { ...obj };
  if (out.pricePaise === undefined && out.price !== undefined) {
    out.pricePaise = toPaise(out.price);
  }
  if (out.compareAtPricePaise === undefined && out.compareAtPrice !== undefined) {
    out.compareAtPricePaise = out.compareAtPrice === null ? null : toPaise(out.compareAtPrice);
  }
  delete out.price;
  delete out.compareAtPrice;
  return out;
}
