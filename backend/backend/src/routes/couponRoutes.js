import { Router } from "express";
import { optionalAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { validateCouponSchema } from "../validators/couponValidator.js";
import * as couponService from "../services/couponService.js";

const router = Router();

router.post(
  "/validate",
  optionalAuthenticate,
  validate({ body: validateCouponSchema }),
  asyncHandler(async (req, res) => {
    const result = await couponService.previewCouponForRequest(req.validated.body, req.user);
    return sendSuccess(res, {
      message: "Coupon is valid",
      data: result,
    });
  })
);

export default router;
