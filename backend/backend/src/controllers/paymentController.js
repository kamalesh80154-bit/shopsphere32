import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import * as paymentService from "../services/paymentService.js";

export const createPaymentOrder = asyncHandler(async (req, res) => {
  const idempotencyKey =
    (typeof req.headers["idempotency-key"] === "string" && req.headers["idempotency-key"].trim()) ||
    req.validated.body.idempotencyKey ||
    null;

  const session = await paymentService.createPaymentOrder({
    orderId: req.validated.body.orderId,
    userId: req.user?.id || null,
    idempotencyKey,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Payment order created successfully",
    data: session,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const order = await paymentService.verifyRazorpayPayment({
    ...req.validated.body,
    userId: req.user?.id || null,
  });
  return sendSuccess(res, {
    message: "Payment verified and order confirmed",
    data: order,
  });
});

export const failPayment = asyncHandler(async (req, res) => {
  const order = await paymentService.markPaymentFailed({
    ...req.validated.body,
    userId: req.user?.id || null,
  });
  return sendSuccess(res, {
    message: "Payment failure recorded; order remains retryable until reservation expires",
    data: order,
  });
});

export const handleWebhook = asyncHandler(async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
  const signature = req.headers["x-razorpay-signature"];
  const eventIdHeader = req.headers["x-razorpay-event-id"] || null;

  const result = await paymentService.handleRazorpayWebhook({
    rawBody,
    signature,
    eventIdHeader,
  });

  return sendSuccess(res, {
    message: result.duplicate ? "Duplicate webhook event ignored" : "Webhook processed successfully",
    data: result,
  });
});
