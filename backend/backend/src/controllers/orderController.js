import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPagination, sendSuccess } from "../utils/apiResponse.js";
import * as orderService from "../services/orderService.js";

function reqMeta(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.headers["user-agent"] || null,
    requestId: req.id || null,
  };
}

export const checkout = asyncHandler(async (req, res) => {
  const guestCartToken =
    (typeof req.headers["x-cart-token"] === "string" && req.headers["x-cart-token"].trim()) ||
    req.cookies?.guest_cart_token ||
    null;

  const idempotencyKey =
    (typeof req.headers["idempotency-key"] === "string" && req.headers["idempotency-key"].trim()) ||
    null;

  const result = await orderService.checkoutOrder({
    user: req.user || null,
    guestCartToken,
    input: req.validated.body,
    idempotencyKey,
    reqMeta: reqMeta(req),
  });

  return sendSuccess(res, {
    statusCode: result.idempotentReplay ? 200 : 201,
    message: result.idempotentReplay
      ? "Existing order returned for idempotency key"
      : "Order created successfully",
    data: {
      order: result.order,
      paymentSession: result.paymentSession,
      idempotentReplay: result.idempotentReplay,
    },
  });
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await orderService.listMyOrders(req.user.id, q);
  return sendSuccess(res, {
    message: "Orders retrieved successfully",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderForUser(req.validated.params.id, req.user);
  return sendSuccess(res, {
    message: "Order details retrieved successfully",
    data: order,
  });
});

export const getOrderTracking = asyncHandler(async (req, res) => {
  const tracking = await orderService.getOrderTrackingForUser(req.validated.params.id, req.user);
  return sendSuccess(res, {
    message: "Order tracking retrieved successfully",
    data: tracking,
  });
});

export const getOrderInvoice = asyncHandler(async (req, res) => {
  const invoice = await orderService.getOrderInvoiceForUser(req.validated.params.id, req.user);
  return sendSuccess(res, {
    message: "Order invoice generated successfully",
    data: invoice,
  });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrderForUser(
    req.validated.params.id,
    req.user,
    req.validated.body.reason,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Order cancelled successfully",
    data: order,
  });
});
