import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { toPaise } from "../utils/money.js";
import { calculateShippingQuote } from "../services/shippingService.js";

const shippingQuoteSchema = z
  .object({
    subtotalPaise: z.coerce.number().int().min(0).optional(),
    subtotal: z.coerce.number().min(0).optional(),
    shippingMethod: z.enum(["standard", "express"]).default("standard"),
    postalCode: z.string().trim().min(4).max(20).optional(),
    country: z.string().trim().length(2).toUpperCase().default("IN"),
  })
  .strict();

const router = Router();

router.post(
  "/calculate",
  validate({ body: shippingQuoteSchema }),
  asyncHandler(async (req, res) => {
    const body = req.validated.body;
    const subtotalPaise =
      body.subtotalPaise !== undefined
        ? body.subtotalPaise
        : body.subtotal !== undefined
          ? toPaise(body.subtotal)
          : 0;

    const quote = calculateShippingQuote({
      subtotalPaise,
      shippingMethod: body.shippingMethod,
      postalCode: body.postalCode || null,
      country: body.country,
    });

    return sendSuccess(res, {
      message: "Shipping quote calculated",
      data: quote,
    });
  })
);

export default router;
