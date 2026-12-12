import { Router } from "express";
import * as orderController from "../controllers/orderController.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  cancelOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
} from "../validators/orderValidator.js";

const router = Router();
router.use(authenticate);

router.get("/", validate({ query: listOrdersQuerySchema }), orderController.listMyOrders);
router.get("/:id", validate({ params: orderIdParamSchema }), orderController.getOrder);
router.get("/:id/tracking", validate({ params: orderIdParamSchema }), orderController.getOrderTracking);
router.get("/:id/invoice", validate({ params: orderIdParamSchema }), orderController.getOrderInvoice);
router.post(
  "/:id/cancel",
  validate({ params: orderIdParamSchema, body: cancelOrderSchema }),
  orderController.cancelOrder
);

export default router;
