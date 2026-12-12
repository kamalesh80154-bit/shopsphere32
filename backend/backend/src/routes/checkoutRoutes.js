import { Router } from "express";
import * as orderController from "../controllers/orderController.js";
import { optionalAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { checkoutSchema } from "../validators/orderValidator.js";

const router = Router();

router.post("/", optionalAuthenticate, validate({ body: checkoutSchema }), orderController.checkout);

export default router;
