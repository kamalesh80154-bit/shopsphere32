import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { createAuthRateLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import {
  changePasswordSchema,
  deactivateAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  updateMeSchema,
  verifyEmailSchema,
} from "../validators/authValidator.js";

const router = Router();
const authLimiter = createAuthRateLimiter();

router.get("/csrf-token", authController.getCsrfToken);
router.post("/register", authLimiter, validate({ body: registerSchema }), authController.register);
router.post("/login", authLimiter, validate({ body: loginSchema }), authController.login);
router.post("/refresh", authLimiter, validate({ body: refreshSchema }), authController.refresh);
router.post("/logout", authController.logout);
router.post("/forgot-password", authLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post("/reset-password", authLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);
router.post("/verify-email", validate({ body: verifyEmailSchema }), authController.verifyEmail);

router.use(authenticate);
router.get("/me", authController.getMe);
router.patch("/me", validate({ body: updateMeSchema }), authController.updateMe);
router.post("/change-password", validate({ body: changePasswordSchema }), authController.changePassword);
router.post("/resend-verification", authController.resendVerification);
router.post("/deactivate", validate({ body: deactivateAccountSchema }), authController.deactivate);

export default router;
