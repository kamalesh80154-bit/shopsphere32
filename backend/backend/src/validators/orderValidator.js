import { z } from 'zod';

export const orderIdParamSchema = z.object({
  id: z.string().uuid('Valid order UUID is required'),
});

const inlineAddressSchema = z
  .object({
    recipientName: z.string().trim().min(2).max(120),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9\s-]{7,20}$/, 'Invalid phone number'),
    line1: z.string().trim().min(3).max(255),
    line2: z.string().trim().max(255).optional().nullable(),
    city: z.string().trim().min(2).max(120),
    state: z.string().trim().min(2).max(120),
    postalCode: z.string().trim().min(4).max(20),
    country: z.string().trim().length(2).toUpperCase().default('IN'),
  })
  .strict();

export const checkoutSchema = z
  .object({
    expectedTotalPaise: z.number().int().nonnegative().optional(),
    addressId: z.string().uuid().optional(),
    shippingAddress: inlineAddressSchema.optional(),
    guestEmail: z.string().trim().email().toLowerCase().optional(),
    paymentMethod: z.enum(['razorpay', 'cod']).default('razorpay'),
    shippingMethod: z.enum(['standard', 'express']).default('standard'),
    couponCode: z.string().trim().min(2).max(50).toUpperCase().optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.addressId && !data.shippingAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shippingAddress'],
        message: 'Either addressId or shippingAddress is required',
      });
    }
  });

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z
    .enum([
      'pending_payment',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded',
    ])
    .optional(),
});

export const cancelOrderSchema = z
  .object({
    reason: z.string().trim().min(3).max(500).default('Cancelled by customer'),
  })
  .strict();

export const createPaymentOrderSchema = z
  .object({
    orderId: z.string().uuid('Valid orderId is required'),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    orderId: z.string().uuid('Valid orderId is required'),
    razorpayOrderId: z.string().trim().min(4).max(120),
    razorpayPaymentId: z.string().trim().min(4).max(120),
    razorpaySignature: z.string().trim().min(16).max(256),
  })
  .strict();

export const failPaymentSchema = z
  .object({
    orderId: z.string().uuid('Valid orderId is required'),
    razorpayOrderId: z.string().trim().min(4).max(120).optional(),
    reason: z.string().trim().max(500).default('Payment failed or cancelled by customer'),
  })
  .strict();
