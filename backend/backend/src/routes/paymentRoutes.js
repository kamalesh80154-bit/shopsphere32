import { getConfig } from '../config/env.js';
import express, { Router } from 'express';
import * as paymentController from '../controllers/paymentController.js';
import { optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createPaymentOrderSchema,
  failPaymentSchema,
  verifyPaymentSchema,
} from '../validators/orderValidator.js';

const router = Router();

// Raw body parser MUST run before JSON parsing on webhook route for HMAC verification
router.post(
  '/webhook',
  express.raw({ type: ['application/json', 'application/*+json', 'text/plain'], limit: '256kb' }),
  paymentController.handleWebhook,
);

router.post(
  '/create-order',
  optionalAuthenticate,
  validate({ body: createPaymentOrderSchema }),
  paymentController.createPaymentOrder,
);
router.post(
  '/verify',
  optionalAuthenticate,
  validate({ body: verifyPaymentSchema }),
  paymentController.verifyPayment,
);
router.post(
  '/fail',
  optionalAuthenticate,
  validate({ body: failPaymentSchema }),
  paymentController.failPayment,
);

router.get('/methods', (_req, res) => {
  const { payment, email } = getConfig();
  const rp = payment.razorpay;
  res.json({
    success: true,
    data: {
      cod: true,
      razorpayTest: rp.isConfigured && rp.keyId.startsWith('rzp_test_'),
      email: email.isConfigured,
    },
  });
});
export default router;
