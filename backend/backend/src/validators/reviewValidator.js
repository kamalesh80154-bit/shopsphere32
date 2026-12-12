import { z } from "zod";

export const reviewIdParamSchema = z.object({
  reviewId: z.string().uuid("Valid review UUID is required"),
});

export const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(["newest", "highest", "lowest"]).default("newest"),
});

export const createReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().min(2).max(160).optional().nullable(),
    comment: z.string().trim().min(3).max(2000).optional().nullable(),
  })
  .strict();

export const updateReviewSchema = createReviewSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  { message: "At least one review field must be provided" }
);
