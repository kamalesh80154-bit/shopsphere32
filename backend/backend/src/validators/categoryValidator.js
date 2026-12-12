import { z } from "zod";

export const categoryIdParamSchema = z.object({
  id: z.string().uuid("Valid category UUID is required"),
});

export const categoryIdOrSlugParamSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(140),
});

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(100).optional(),
  parentId: z.string().uuid().optional(),
  includeInactive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(140)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens")
      .optional(),
    parentId: z.string().uuid().optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    imageUrl: z.string().trim().url().optional().nullable(),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  })
  .strict();

export const updateCategorySchema = createCategorySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one category field must be provided" }
);

export const deleteCategoryQuerySchema = z.object({
  reassignTo: z.string().uuid().optional(),
  archive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
