import { Router } from "express";
import * as productController from "../controllers/productController.js";
import * as reviewController from "../controllers/reviewController.js";
import { authenticate, authorize, optionalAuthenticate } from "../middleware/auth.js";
import { createImageUploadMiddleware } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import {
  addImageUrlSchema,
  createProductSchema,
  createVariantSchema,
  listProductsQuerySchema,
  patchProductSchema,
  patchVariantSchema,
  productIdOrSlugParamSchema,
  productIdParamSchema,
  productImageParamsSchema,
  productVariantParamsSchema,
  replaceProductSchema,
} from "../validators/productValidator.js";
import { createReviewSchema, listReviewsQuerySchema } from "../validators/reviewValidator.js";

const router = Router();
const upload = createImageUploadMiddleware();

router.get(
  "/",
  optionalAuthenticate,
  validate({ query: listProductsQuerySchema }),
  productController.listProducts
);
router.get("/featured", productController.getFeaturedProducts);
router.get(
  "/:idOrSlug",
  optionalAuthenticate,
  validate({ params: productIdOrSlugParamSchema }),
  productController.getProduct
);
router.get(
  "/:idOrSlug/related",
  validate({ params: productIdOrSlugParamSchema }),
  productController.getRelatedProducts
);

// Product reviews nested routes
router.get(
  "/:idOrSlug/reviews",
  validate({ params: productIdOrSlugParamSchema, query: listReviewsQuerySchema }),
  reviewController.listProductReviews
);
router.post(
  "/:id/reviews",
  authenticate,
  validate({ params: productIdParamSchema, body: createReviewSchema }),
  reviewController.createReview
);

// Admin & Staff catalog mutations
router.use(authenticate, authorize("admin", "staff"));
router.post("/", validate({ body: createProductSchema }), productController.createProduct);
router.put(
  "/:id",
  validate({ params: productIdParamSchema, body: replaceProductSchema }),
  productController.replaceProduct
);
router.patch(
  "/:id",
  validate({ params: productIdParamSchema, body: patchProductSchema }),
  productController.patchProduct
);
router.delete("/:id", validate({ params: productIdParamSchema }), productController.deleteProduct);

router.post(
  "/:id/images",
  validate({ params: productIdParamSchema }),
  upload.single("image"),
  validate({ body: addImageUrlSchema }),
  productController.uploadProductImage
);
router.delete(
  "/:id/images/:imageId",
  validate({ params: productImageParamsSchema }),
  productController.deleteProductImage
);

router.post(
  "/:id/variants",
  validate({ params: productIdParamSchema, body: createVariantSchema }),
  productController.createVariant
);
router.patch(
  "/:id/variants/:variantId",
  validate({ params: productVariantParamsSchema, body: patchVariantSchema }),
  productController.patchVariant
);
router.delete(
  "/:id/variants/:variantId",
  validate({ params: productVariantParamsSchema }),
  productController.deleteVariant
);

export default router;
