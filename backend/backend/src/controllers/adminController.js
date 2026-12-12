import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPagination, sendSuccess } from "../utils/apiResponse.js";
import * as adminService from "../services/adminService.js";
import * as categoryService from "../services/categoryService.js";
import * as couponService from "../services/couponService.js";
import * as paymentService from "../services/paymentService.js";
import * as productService from "../services/productService.js";

function reqMeta(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.headers["user-agent"] || null,
    requestId: req.id || null,
  };
}

export const getDashboard = asyncHandler(async (_req, res) => {
  const stats = await adminService.getDashboard();
  return sendSuccess(res, {
    message: "Admin dashboard metrics retrieved",
    data: stats,
  });
});

export const listProductsAdmin = asyncHandler(async (req, res) => {
  const q = { ...req.validated.query, status: req.validated.query.status || "all" };
  const result = await productService.listProducts(q, req.user.role);
  return sendSuccess(res, {
    message: "Admin products retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const listCategoriesAdmin = asyncHandler(async (req, res) => {
  const q = { ...req.validated.query, includeInactive: true };
  const result = await categoryService.listCategories(q, req.user.role);
  return sendSuccess(res, {
    message: "Admin categories retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const listInventory = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listInventory({
    page: q.page,
    limit: q.limit,
    search: q.search,
    lowStockOnly: false,
  });
  return sendSuccess(res, {
    message: "Inventory retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const listLowStockInventory = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listInventory({
    page: q.page,
    limit: q.limit,
    search: q.search,
    lowStockOnly: true,
  });
  return sendSuccess(res, {
    message: "Low-stock inventory retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const adjustInventory = asyncHandler(async (req, res) => {
  const updated = await adminService.adjustInventory(
    req.validated.params.inventoryId,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Inventory adjusted successfully",
    data: updated,
  });
});

export const listOrders = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listOrders(q);
  return sendSuccess(res, {
    message: "Orders retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const getOrderDetail = asyncHandler(async (req, res) => {
  const detail = await adminService.getOrderDetail(req.validated.params.id);
  return sendSuccess(res, {
    message: "Order detail retrieved",
    data: detail,
  });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const detail = await adminService.updateOrderStatus(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Order status updated",
    data: detail,
  });
});

export const updateShipment = asyncHandler(async (req, res) => {
  const detail = await adminService.updateOrderShipment(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Order shipment updated",
    data: detail,
  });
});

export const listCustomers = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listCustomers(q);
  return sendSuccess(res, {
    message: "Customers retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const customer = await adminService.getCustomerDetail(req.validated.params.id);
  return sendSuccess(res, {
    message: "Customer details retrieved",
    data: customer,
  });
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const updated = await adminService.updateCustomer(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Customer updated successfully",
    data: updated,
  });
});

export const listCoupons = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await couponService.listCouponsAdmin(q);
  return sendSuccess(res, {
    message: "Coupons retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.createCouponAdmin(req.validated.body, req.user, reqMeta(req));
  return sendSuccess(res, {
    statusCode: 201,
    message: "Coupon created successfully",
    data: coupon,
  });
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.updateCouponAdmin(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Coupon updated successfully",
    data: coupon,
  });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const result = await couponService.deleteCouponAdmin(
    req.validated.params.id,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Coupon deleted successfully",
    data: result,
  });
});

export const listReviews = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listReviews(q);
  return sendSuccess(res, {
    message: "Reviews retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const moderateReview = asyncHandler(async (req, res) => {
  const updated = await adminService.moderateReview(
    req.validated.params.id,
    req.validated.body.status,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Review moderation status updated",
    data: updated,
  });
});

export const listPayments = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listPayments(q);
  return sendSuccess(res, {
    message: "Payments retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const listRefunds = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listRefunds(q);
  return sendSuccess(res, {
    message: "Refunds retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const refundPayment = asyncHandler(async (req, res) => {
  const refund = await paymentService.processRefund(
    { paymentId: req.validated.params.paymentId, ...req.validated.body },
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: "Refund processed successfully",
    data: refund,
  });
});

export const salesReport = asyncHandler(async (req, res) => {
  const data = await adminService.getSalesReport(req.validated.query);
  return sendSuccess(res, {
    message: "Sales report generated",
    data,
  });
});

export const revenueReport = asyncHandler(async (req, res) => {
  const data = await adminService.getRevenueReport(req.validated.query);
  return sendSuccess(res, {
    message: "Revenue report generated",
    data,
  });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await adminService.listAuditLogs(q);
  return sendSuccess(res, {
    message: "Audit logs retrieved",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});
