import { z } from "zod";
import { toPaise } from "../utils/money.js";

export const couponIdParamSchema = z.object({
  id: z.string().uuid("Valid coupon UUID is required"),
});

export const validateCouponSchema = z
  .object({
    code: z.string().trim().min(2).max(50).toUpperCase(),
    subtotalPaise: z.coerce.number().int().min(0).optional(),
    subtotal: z.coerce.number().min(0).optional(),
  })
  .strict();

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .toUpperCase()
      .regex(/^[A-Z0-9_-]+$/, "Coupon code can only contain letters, numbers, hyphens, and underscores"),
    description: z.string().trim().max(500).optional().nullable(),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.coerce.number().positive(),
    minOrderPaise: z.coerce.number().int().min(0).default(0),
    minOrderAmount: z.coerce.number().min(0).optional(),
    maxDiscountPaise: z.coerce.number().int().min(0).optional().nullable(),
    maxDiscountAmount: z.coerce.number().min(0).optional().nullable(),
    usageLimit: z.coerce.number().int().min(1).optional().nullable(),
    perUserLimit: z.coerce.number().int().min(1).default(1),
    startsAt: z.string().datetime().optional(),
    expiresAt: z.string().datetime().optional().nullable(),
    isActive: z.boolean().default(true),
  })
  .strict()
  .superRefine((c, ctx) => {
    if (c.discountType === "percentage" && c.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100",
      });
    }
  });

export const patchCouponSchema = z
  .object({
    description: z.string().trim().max(500).optional().nullable(),
    discountType: z.enum(["percentage", "fixed"]).optional(),
    discountValue: z.coerce.number().positive().optional(),
    minOrderPaise: z.coerce.number().int().min(0).optional(),
    maxDiscountPaise: z.coerce.number().int().min(0).optional().nullable(),
    usageLimit: z.coerce.number().int().min(1).optional().nullable(),
    perUserLimit: z.coerce.number().int().min(1).optional(),
    startsAt: z.string().datetime().optional(),
    expiresAt: z.string().datetime().optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one coupon field is required",
  });

export function normalizeCouponInput(input) {
  const out = { ...input };
  if (out.minOrderAmount !== undefined && input.minOrderPaise === undefined) {
    out.minOrderPaise = toPaise(out.minOrderAmount);
  }
  if (out.maxDiscountAmount !== undefined && input.maxDiscountPaise === undefined) {
    out.maxDiscountPaise = out.maxDiscountAmount === null ? null : toPaise(out.maxDiscountAmount);
  }
  delete out.minOrderAmount;
  delete out.maxDiscountAmount;
  return out;
}
