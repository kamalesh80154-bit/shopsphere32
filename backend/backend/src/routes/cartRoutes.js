import { Router } from "express";
import * as cartController from "../controllers/cartController.js";
import { authenticate, optionalAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  addCartItemSchema,
  applyCartCouponSchema,
  cartItemIdParamSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from "../validators/cartValidator.js";

const router = Router();

router.get("/", optionalAuthenticate, cartController.getCart);
router.post(
  "/items",
  optionalAuthenticate,
  validate({ body: addCartItemSchema }),
  cartController.addItem
);
router.patch(
  "/items/:itemId",
  optionalAuthenticate,
  validate({ params: cartItemIdParamSchema, body: updateCartItemSchema }),
  cartController.updateItem
);
router.delete(
  "/items/:itemId",
  optionalAuthenticate,
  validate({ params: cartItemIdParamSchema }),
  cartController.removeItem
);
router.delete("/", optionalAuthenticate, cartController.clearCart);
router.post(
  "/apply-coupon",
  optionalAuthenticate,
  validate({ body: applyCartCouponSchema }),
  cartController.applyCoupon
);
router.delete("/coupon", optionalAuthenticate, cartController.removeCoupon);
router.post(
  "/merge",
  authenticate,
  validate({ body: mergeCartSchema }),
  cartController.mergeCart
);

export default router;
