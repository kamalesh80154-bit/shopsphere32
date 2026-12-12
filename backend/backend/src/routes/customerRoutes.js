import { Router } from "express";
import * as customerController from "../controllers/customerController.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { updateMeSchema } from "../validators/authValidator.js";
import {
  addressIdParamSchema,
  addWishlistSchema,
  createAddressSchema,
  notificationPreferencesSchema,
  productIdParamSchema,
  updateAddressSchema,
  uuidParamSchema,
} from "../validators/customerValidator.js";

export function createCustomerRouter() {
  const router = Router();
  router.use(authenticate);

  router.get("/me", customerController.getProfile);
  router.patch("/me", validate({ body: updateMeSchema }), customerController.updateProfile);

  router.get("/me/addresses", customerController.listAddresses);
  router.post("/me/addresses", validate({ body: createAddressSchema }), customerController.createAddress);
  router.put(
    "/me/addresses/:addressId",
    validate({ params: addressIdParamSchema, body: createAddressSchema }),
    customerController.updateAddress
  );
  router.patch(
    "/me/addresses/:addressId",
    validate({ params: addressIdParamSchema, body: updateAddressSchema }),
    customerController.updateAddress
  );
  router.patch(
    "/me/addresses/:addressId/default",
    validate({ params: addressIdParamSchema }),
    customerController.setDefaultAddress
  );
  router.delete(
    "/me/addresses/:addressId",
    validate({ params: addressIdParamSchema }),
    customerController.deleteAddress
  );

  router.get("/me/notifications", customerController.listNotifications);
  router.patch("/me/notifications/read-all", customerController.markAllNotificationsRead);
  router.patch(
    "/me/notifications/:id/read",
    validate({ params: uuidParamSchema }),
    customerController.markNotificationRead
  );
  router.patch(
    "/me/notification-preferences",
    validate({ body: notificationPreferencesSchema }),
    customerController.updateNotificationPreferences
  );

  return router;
}

export function createWishlistRouter() {
  const router = Router();
  router.use(authenticate);

  router.get("/", customerController.getWishlist);
  router.post("/", validate({ body: addWishlistSchema }), customerController.addToWishlist);
  router.delete(
    "/:productId",
    validate({ params: productIdParamSchema }),
    customerController.removeFromWishlist
  );

  return router;
}
