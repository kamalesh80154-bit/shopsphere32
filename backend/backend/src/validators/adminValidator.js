import { z } from "zod";
import { toPaise } from "../utils/money.js";

export const idParamSchema = z.object({
  id: z.string().uuid("Valid UUID is required"),
});

export const inventoryIdParamSchema = z.object({
  inventoryId: z.string().uuid("Valid inventory UUID is required"),
});

export const paymentIdParamSchema = z.object({
  paymentId: z.string().uuid("Valid payment UUID is required"),
});

export const adminPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.string().trim().max(40).optional(),
  sort: z.string().trim().max(40).optional(),
});

export const adjustInventorySchema = z
  .object({
    delta: z.coerce.number().int().min(-100000).max(100000).optional(),
    quantityOnHand: z.coerce.number().int().min(0).max(1000000).optional(),
    lowStockThreshold: z.coerce.number().int().min(0).max(10000).optional(),
    reason: z.string().trim().min(2).max(80).default("admin_adjustment"),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .strict()
  .refine(
    (d) => d.delta !== undefined || d.quantityOnHand !== undefined || d.lowStockThreshold !== undefined,
    { message: "Provide delta, quantityOnHand, or lowStockThreshold" }
  );

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(["confirmed", "processing", "shipped", "delivered", "cancelled"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateShipmentSchema = z
  .object({
    carrier: z.string().trim().min(1).max(100).optional().nullable(),
    trackingNumber: z.string().trim().min(1).max(120).optional().nullable(),
    trackingUrl: z.string().trim().url().optional().nullable(),
    status: z
      .enum([
        "pending",
        "packed",
        "shipped",
        "in_transit",
        "out_for_delivery",
        "delivered",
        "returned",
        "cancelled",
      ])
      .optional(),
    estimatedDeliveryAt: z.string().datetime().optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one shipment field must be provided",
  });

export const updateCustomerAdminSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(["customer", "staff", "admin"]).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: "Provide isActive or role to update",
  });

export const moderateReviewSchema = z
  .object({
    status: z.enum(["published", "hidden", "flagged"]),
  })
  .strict();

export const createRefundSchema = z
  .object({
    amountPaise: z.coerce.number().int().positive().optional(),
    amount: z.coerce.number().positive().optional(),
    reason: z.string().trim().min(3).max(500).default("Admin initiated refund"),
    restock: z.boolean().default(true),
  })
  .strict()
  .transform((d) => {
    const amountPaise =
      d.amountPaise !== undefined
        ? d.amountPaise
        : d.amount !== undefined
          ? toPaise(d.amount)
          : null;
    return {
      amountPaise,
      reason: d.reason,
      restock: d.restock,
    };
  });

export const reportsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  groupBy: z.enum(["day", "month"]).default("day"),
});
