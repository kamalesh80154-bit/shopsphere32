import { Router } from "express";
import * as reviewController from "../controllers/reviewController.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { reviewIdParamSchema, updateReviewSchema } from "../validators/reviewValidator.js";

const router = Router();
router.use(authenticate);

router.patch(
  "/:reviewId",
  validate({ params: reviewIdParamSchema, body: updateReviewSchema }),
  reviewController.updateReview
);
router.delete(
  "/:reviewId",
  validate({ params: reviewIdParamSchema }),
  reviewController.deleteReview
);

export default router;
