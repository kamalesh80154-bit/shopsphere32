import { Router } from "express";
import * as adminController from "../controllers/adminController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  adjustInventorySchema,
  adminPaginationQuerySchema,
  createRefundSchema,
  idParamSchema,
  inventoryIdParamSchema,
  moderateReviewSchema,
  paymentIdParamSchema,
  reportsQuerySchema,
  updateCustomerAdminSchema,
  updateOrderStatusSchema,
  updateShipmentSchema,
} from "../validators/adminValidator.js";
import { listCategoriesQuerySchema } from "../validators/categoryValidator.js";
import { couponIdParamSchema, createCouponSchema, patchCouponSchema } from "../validators/couponValidator.js";
import { listProductsQuerySchema } from "../validators/productValidator.js";

const router = Router();
router.use(authenticate, authorize("admin", "staff"));

router.get("/dashboard", adminController.getDashboard);

router.get(
  "/products",
  validate({ query: listProductsQuerySchema }),
  adminController.listProductsAdmin
);
router.get(
  "/categories",
  validate({ query: listCategoriesQuerySchema }),
  adminController.listCategoriesAdmin
);

router.get(
  "/inventory",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listInventory
);
router.get(
  "/inventory/low-stock",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listLowStockInventory
);
router.patch(
  "/inventory/:inventoryId",
  validate({ params: inventoryIdParamSchema, body: adjustInventorySchema }),
  adminController.adjustInventory
);

router.get(
  "/orders",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listOrders
);
router.get("/orders/:id", validate({ params: idParamSchema }), adminController.getOrderDetail);
router.patch(
  "/orders/:id/status",
  validate({ params: idParamSchema, body: updateOrderStatusSchema }),
  adminController.updateOrderStatus
);
router.patch(
  "/orders/:id/shipment",
  validate({ params: idParamSchema, body: updateShipmentSchema }),
  adminController.updateShipment
);

router.get(
  "/customers",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listCustomers
);
router.get("/customers/:id", validate({ params: idParamSchema }), adminController.getCustomer);
router.patch(
  "/customers/:id",
  authorize("admin"),
  validate({ params: idParamSchema, body: updateCustomerAdminSchema }),
  adminController.updateCustomer
);

router.get(
  "/coupons",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listCoupons
);
router.post("/coupons", validate({ body: createCouponSchema }), adminController.createCoupon);
router.patch(
  "/coupons/:id",
  validate({ params: couponIdParamSchema, body: patchCouponSchema }),
  adminController.updateCoupon
);
router.delete(
  "/coupons/:id",
  authorize("admin"),
  validate({ params: couponIdParamSchema }),
  adminController.deleteCoupon
);

router.get(
  "/reviews",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listReviews
);
router.patch(
  "/reviews/:id/status",
  validate({ params: idParamSchema, body: moderateReviewSchema }),
  adminController.moderateReview
);

router.get(
  "/payments",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listPayments
);
router.get(
  "/refunds",
  validate({ query: adminPaginationQuerySchema }),
  adminController.listRefunds
);
router.post(
  "/payments/:paymentId/refund",
  authorize("admin"),
  validate({ params: paymentIdParamSchema, body: createRefundSchema }),
  adminController.refundPayment
);

router.get(
  "/reports/sales",
  validate({ query: reportsQuerySchema }),
  adminController.salesReport
);
router.get(
  "/reports/revenue",
  validate({ query: reportsQuerySchema }),
  adminController.revenueReport
);

router.get(
  "/audit-logs",
  authorize("admin"),
  validate({ query: adminPaginationQuerySchema }),
  adminController.listAuditLogs
);

export default router;
