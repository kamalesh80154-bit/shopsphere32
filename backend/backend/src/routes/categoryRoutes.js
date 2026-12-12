import { Router } from "express";
import * as categoryController from "../controllers/categoryController.js";
import { authenticate, authorize, optionalAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  categoryIdOrSlugParamSchema,
  categoryIdParamSchema,
  createCategorySchema,
  deleteCategoryQuerySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from "../validators/categoryValidator.js";

const router = Router();

router.get(
  "/",
  optionalAuthenticate,
  validate({ query: listCategoriesQuerySchema }),
  categoryController.listCategories
);
router.get(
  "/:idOrSlug",
  optionalAuthenticate,
  validate({ params: categoryIdOrSlugParamSchema }),
  categoryController.getCategory
);

router.use(authenticate, authorize("admin", "staff"));
router.post("/", validate({ body: createCategorySchema }), categoryController.createCategory);
router.put(
  "/:id",
  validate({ params: categoryIdParamSchema, body: createCategorySchema }),
  categoryController.updateCategory
);
router.patch(
  "/:id",
  validate({ params: categoryIdParamSchema, body: updateCategorySchema }),
  categoryController.updateCategory
);
router.delete(
  "/:id",
  validate({ params: categoryIdParamSchema, query: deleteCategoryQuerySchema }),
  categoryController.deleteCategory
);

export default router;
