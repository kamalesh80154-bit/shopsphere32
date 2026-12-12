import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { getConfig } from '../config/env.js';
import { query, withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { computeHmacSha256Hex, timingSafeEqualHex } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import {
  commitReservedInventory,
  restockOrderInventory,
} from '../repositories/inventoryRepository.js';
import {
  clearCartItems,
  findActiveCartByUserId,
  markCartConverted,
} from '../repositories/cartRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import { recordAuditLog } from './auditService.js';
import { notifyPaymentConfirmed, notifyRefundUpdated } from './notificationService.js';

function getRazorpayClient() {
  const config = getConfig();
  if (
    config.payment.razorpay.isConfigured &&
    !config.payment.razorpay.keyId.startsWith('rzp_test_')
  ) {
    throw AppError.serviceUnavailable(
      'Only test-mode payments are supported',
      'TEST_MODE_REQUIRED',
    );
  }
  if (!config.payment.razorpay.isConfigured) {
    return null;
  }
  return new Razorpay({
    key_id: config.payment.razorpay.keyId,
    key_secret: config.payment.razorpay.keySecret,
  });
}

function resolveVerificationSecret() {
  const config = getConfig();
  if (config.payment.razorpay.keySecret) {
    return config.payment.razorpay.keySecret;
  }
  if (!config.isTest) {
    throw AppError.serviceUnavailable(
      'Razorpay credentials are not configured',
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
    );
  }
  // Only isolated automated tests may sign fixture callbacks.
  return config.auth.accessSecret;
}

export async function createPaymentOrder({ orderId, userId = null, idempotencyKey = null }) {
  const config = getConfig();

  if (idempotencyKey) {
    const existingByIdem = await query(
      'SELECT * FROM payments WHERE idempotency_key = $1 AND order_id = $2 AND user_id IS NOT DISTINCT FROM $3 LIMIT 1',
      [idempotencyKey, orderId, userId],
    );
    if (existingByIdem.rowCount > 0) {
      const p = existingByIdem.rows[0];
      return {
        paymentId: p.id,
        orderId: p.order_id,
        provider: p.provider,
        providerOrderId: p.provider_order_id,
        amountPaise: Number(p.amount_paise),
        currency: p.currency,
        status: p.status,
        keyId: config.payment.razorpay.keyId || null,
        mode: config.payment.razorpay.isConfigured ? 'live_or_sandbox' : 'test_stub',
      };
    }
  }

  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  }
  if (order.user_id && order.user_id !== userId) {
    throw AppError.forbidden('You do not have access to this order', 'FORBIDDEN_ORDER_ACCESS');
  }
  if (order.payment_method !== 'razorpay') {
    throw AppError.badRequest(
      'This order uses Cash on Delivery and does not require online payment',
      'INVALID_PAYMENT_METHOD',
    );
  }
  if (order.payment_status === 'paid') {
    throw AppError.conflict('Order has already been paid', 'ORDER_ALREADY_PAID');
  }
  if (order.status !== 'pending_payment') {
    throw AppError.conflict(
      `Cannot initiate payment for order in status "${order.status}"`,
      'ORDER_NOT_PAYABLE',
    );
  }
  if (order.reservation_expires_at && new Date(order.reservation_expires_at) <= new Date()) {
    throw AppError.conflict(
      'Order reservation has expired. Please create a new checkout.',
      'RESERVATION_EXPIRED',
    );
  }

  const razorpayClient = getRazorpayClient();
  let providerOrderId;
  let provider = 'razorpay';
  let gatewayMode = 'razorpay';

  if (razorpayClient) {
    const rpOrder = await razorpayClient.orders.create({
      amount: Number(order.total_paise),
      currency: order.currency,
      receipt: order.order_number,
      notes: { orderId: order.id },
    });
    providerOrderId = rpOrder.id;
  } else {
    if (!config.isTest) {
      throw AppError.serviceUnavailable(
        'Razorpay test credentials are not configured',
        'PAYMENT_GATEWAY_NOT_CONFIGURED',
      );
    }
    providerOrderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
    provider = 'razorpay_test';
    gatewayMode = 'test_stub';
    logger.warn(
      'Razorpay credentials missing — creating test_stub payment order (never auto-marked paid)',
      {
        orderId: order.id,
        providerOrderId,
      },
    );
  }

  const paymentRes = await query(
    `INSERT INTO payments
      (order_id, user_id, provider, provider_order_id, idempotency_key, amount_paise, currency, status, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'created', $8::jsonb)
     RETURNING *`,
    [
      order.id,
      order.user_id,
      provider,
      providerOrderId,
      idempotencyKey,
      order.total_paise,
      order.currency,
      JSON.stringify({ mode: gatewayMode }),
    ],
  );

  const p = paymentRes.rows[0];
  return {
    paymentId: p.id,
    orderId: order.id,
    orderNumber: order.order_number,
    provider: p.provider,
    providerOrderId: p.provider_order_id,
    amountPaise: Number(p.amount_paise),
    currency: p.currency,
    status: p.status,
    keyId: config.payment.razorpay.keyId || null,
    mode: gatewayMode,
  };
}

async function finalizeSuccessfulPaymentInTx(
  client,
  { paymentRow, orderRow, providerPaymentId, providerSignature, actorUserId = null },
) {
  if (paymentRow.status === 'captured' && orderRow.payment_status === 'paid') {
    return { alreadyCaptured: true, orderId: orderRow.id };
  }

  await client.query(
    `UPDATE payments
     SET status = 'captured',
         provider_payment_id = COALESCE(provider_payment_id, $2),
         provider_signature = COALESCE(provider_signature, $3),
         verified_at = NOW()
     WHERE id = $1`,
    [paymentRow.id, providerPaymentId, providerSignature],
  );

  await client.query(
    `UPDATE orders
     SET status = 'confirmed',
         payment_status = 'paid',
         reservation_expires_at = NULL
     WHERE id = $1`,
    [orderRow.id],
  );

  const items = await orderRepo.getOrderItems(orderRow.id, client);
  await commitReservedInventory(client, items, orderRow.id, actorUserId);

  if (orderRow.user_id) {
    const cart = await findActiveCartByUserId(orderRow.user_id, client);
    if (cart) {
      await clearCartItems(cart.id, client);
      await markCartConverted(cart.id, client);
    }
  }

  return { alreadyCaptured: false, orderId: orderRow.id };
}

export async function verifyRazorpayPayment({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  userId = null,
}) {
  const secret = resolveVerificationSecret();
  const expectedSig = computeHmacSha256Hex(secret, `${razorpayOrderId}|${razorpayPaymentId}`);

  if (!timingSafeEqualHex(expectedSig, razorpaySignature)) {
    throw AppError.badRequest('Payment signature verification failed', 'INVALID_PAYMENT_SIGNATURE');
  }

  const provider = getRazorpayClient();
  const capture = provider ? await provider.payments.fetch(razorpayPaymentId) : null;
  if (
    provider &&
    (!capture || capture.status !== 'captured' || capture.order_id !== razorpayOrderId)
  ) {
    throw AppError.conflict(
      'Capture not confirmed. Refresh your order before retrying.',
      'PAYMENT_PENDING',
    );
  }
  const outcome = await withTransaction(async (client) => {
    const payRes = await client.query(
      'SELECT * FROM payments WHERE provider_order_id = $1 AND order_id = $2 FOR UPDATE',
      [razorpayOrderId, orderId],
    );
    if (payRes.rowCount === 0) {
      throw AppError.notFound('Payment session not found for order', 'PAYMENT_NOT_FOUND');
    }
    const paymentRow = payRes.rows[0];

    const orderRow = await orderRepo.findOrderById(orderId, client, { lock: true });
    if (!orderRow) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }
    if (orderRow.user_id && orderRow.user_id !== userId) {
      throw AppError.forbidden('You do not have access to this order', 'FORBIDDEN_ORDER_ACCESS');
    }
    if (
      capture &&
      (Number(capture.amount) !== Number(orderRow.total_paise) ||
        capture.currency !== orderRow.currency)
    ) {
      throw AppError.conflict('Payment amount mismatch', 'PAYMENT_MISMATCH');
    }
    if (orderRow.status === 'cancelled') {
      throw AppError.conflict('Order was cancelled before payment verification', 'ORDER_CANCELLED');
    }

    const result = await finalizeSuccessfulPaymentInTx(client, {
      paymentRow,
      orderRow,
      providerPaymentId: razorpayPaymentId,
      providerSignature: razorpaySignature,
      actorUserId: userId,
    });

    let recipientEmail = orderRow.guest_email;
    if (!recipientEmail && orderRow.user_id) {
      const userRes = await client.query('SELECT email FROM users WHERE id = $1', [
        orderRow.user_id,
      ]);
      recipientEmail = userRes.rows[0]?.email || null;
    }

    return {
      ...result,
      orderRow,
      paymentId: paymentRow.id,
      recipientEmail,
    };
  });

  if (!outcome.alreadyCaptured) {
    await notifyPaymentConfirmed({
      userId: outcome.orderRow.user_id,
      email: outcome.recipientEmail,
      orderNumber: outcome.orderRow.order_number,
      amountPaise: outcome.orderRow.total_paise,
      paymentId: razorpayPaymentId,
    });
  }

  return orderRepo.getOrderDetail(outcome.orderId);
}

export async function markPaymentFailed({
  orderId,
  razorpayOrderId = null,
  reason,
  userId = null,
}) {
  return withTransaction(async (client) => {
    const orderRow = await orderRepo.findOrderById(orderId, client, { lock: true });
    if (!orderRow) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }
    if (orderRow.user_id && orderRow.user_id !== userId) {
      throw AppError.forbidden('You do not have access to this order', 'FORBIDDEN_ORDER_ACCESS');
    }
    if (orderRow.payment_status === 'paid') {
      throw AppError.conflict('Order is already paid', 'ORDER_ALREADY_PAID');
    }

    if (razorpayOrderId) {
      await client.query(
        `UPDATE payments
         SET status = 'failed', failure_reason = $3
         WHERE provider_order_id = $1 AND order_id = $2 AND status <> 'captured'`,
        [razorpayOrderId, orderId, reason],
      );
    }

    await client.query(
      `UPDATE orders
       SET payment_status = 'failed'
       WHERE id = $1 AND payment_status <> 'paid'`,
      [orderId],
    );

    return orderRepo.getOrderDetail(orderId, client);
  });
}

export async function handleRazorpayWebhook({ rawBody, signature, eventIdHeader = null }) {
  const config = getConfig();
  const webhookSecret = config.payment.razorpay.webhookSecret;

  if (!webhookSecret) {
    throw AppError.serviceUnavailable(
      'RAZORPAY_WEBHOOK_SECRET is not configured',
      'WEBHOOK_NOT_CONFIGURED',
    );
  }
  if (!signature) {
    throw AppError.unauthorized('Missing webhook signature header', 'MISSING_WEBHOOK_SIGNATURE');
  }

  const expectedSig = computeHmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqualHex(expectedSig, signature)) {
    throw AppError.unauthorized('Invalid webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
  }

  const payload = JSON.parse(rawBody.toString('utf8'));
  const eventType = payload?.event || 'unknown';
  const derivedEventId =
    eventIdHeader ||
    payload?.payload?.payment?.entity?.id ||
    payload?.payload?.refund?.entity?.id ||
    crypto.createHash('sha256').update(rawBody).digest('hex');
  const eventKey = `${eventType}:${derivedEventId}`;

  return withTransaction(async (client) => {
    const insertedEvent = await client.query(
      `INSERT INTO webhook_events (provider, event_id, event_type, payload)
       VALUES ('razorpay', $1, $2, $3::jsonb)
       ON CONFLICT (provider, event_id) DO NOTHING
       RETURNING id`,
      [eventKey, eventType, JSON.stringify(payload)],
    );

    if (insertedEvent.rowCount === 0) {
      return { processed: false, duplicate: true, eventType, eventId: eventKey };
    }

    const paymentEntity = payload?.payload?.payment?.entity;

    if (eventType === 'payment.captured' && paymentEntity?.order_id) {
      const payRes = await client.query(
        'SELECT * FROM payments WHERE provider_order_id = $1 FOR UPDATE',
        [paymentEntity.order_id],
      );
      if (payRes.rowCount > 0) {
        const paymentRow = payRes.rows[0];
        const orderRow = await orderRepo.findOrderById(paymentRow.order_id, client, { lock: true });
        if (
          orderRow &&
          !getConfig().isTest &&
          (Number(paymentEntity.amount) !== Number(orderRow.total_paise) ||
            paymentEntity.currency !== orderRow.currency)
        ) {
          throw AppError.conflict('Payment amount mismatch', 'PAYMENT_MISMATCH');
        }
        if (orderRow && orderRow.status !== 'cancelled') {
          await finalizeSuccessfulPaymentInTx(client, {
            paymentRow,
            orderRow,
            providerPaymentId: paymentEntity.id,
            providerSignature: signature,
          });
        }
      }
    } else if (eventType === 'payment.failed' && paymentEntity?.order_id) {
      const payRes = await client.query(
        'SELECT * FROM payments WHERE provider_order_id = $1 FOR UPDATE',
        [paymentEntity.order_id],
      );
      if (payRes.rowCount > 0) {
        const paymentRow = payRes.rows[0];
        if (paymentRow.status !== 'captured') {
          await client.query(
            "UPDATE payments SET status = 'failed', failure_reason = $2 WHERE id = $1",
            [paymentRow.id, paymentEntity.error_description || 'Webhook payment failed'],
          );
          await client.query(
            "UPDATE orders SET payment_status = 'failed' WHERE id = $1 AND payment_status <> 'paid'",
            [paymentRow.order_id],
          );
        }
      }
    }

    return { processed: true, duplicate: false, eventType, eventId: eventKey };
  });
}

export async function processRefund(
  { paymentId, amountPaise = null, reason, restock = true },
  actor,
  reqMeta,
) {
  const config = getConfig();
  const razorpayClient = getRazorpayClient();

  const refundResult = await withTransaction(async (client) => {
    const payRes = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [
      paymentId,
    ]);
    if (payRes.rowCount === 0) {
      throw AppError.notFound('Payment not found', 'PAYMENT_NOT_FOUND');
    }
    const payment = payRes.rows[0];
    if (!['captured', 'partially_refunded'].includes(payment.status)) {
      throw AppError.badRequest(
        `Cannot refund payment in status "${payment.status}"`,
        'PAYMENT_NOT_REFUNDABLE',
      );
    }

    const existingRefundsRes = await client.query(
      "SELECT COALESCE(SUM(amount_paise), 0)::bigint AS refunded_total FROM refunds WHERE payment_id = $1 AND status = 'processed'",
      [paymentId],
    );
    const alreadyRefunded = Number(existingRefundsRes.rows[0].refunded_total);
    const maxRefundable = Number(payment.amount_paise) - alreadyRefunded;
    const requestedAmount = amountPaise ?? maxRefundable;

    if (requestedAmount <= 0 || requestedAmount > maxRefundable) {
      throw AppError.badRequest(
        `Refund amount must be between 1 and ${maxRefundable} paise`,
        'INVALID_REFUND_AMOUNT',
      );
    }

    let providerRefundId;
    if (razorpayClient && payment.provider_payment_id && payment.provider === 'razorpay') {
      const rpRefund = await razorpayClient.payments.refund(payment.provider_payment_id, {
        amount: requestedAmount,
        notes: { reason: reason || 'Admin refund' },
      });
      providerRefundId = rpRefund.id;
    } else {
      if (config.isProduction && payment.provider === 'razorpay') {
        throw AppError.serviceUnavailable(
          'Razorpay credentials required to process live refund',
          'PAYMENT_GATEWAY_NOT_CONFIGURED',
        );
      }
      providerRefundId = `rfnd_test_${crypto.randomBytes(8).toString('hex')}`;
    }

    const rfRes = await client.query(
      `INSERT INTO refunds (payment_id, order_id, provider_refund_id, amount_paise, reason, status, initiated_by)
       VALUES ($1, $2, $3, $4, $5, 'processed', $6)
       RETURNING *`,
      [paymentId, payment.order_id, providerRefundId, requestedAmount, reason || null, actor.id],
    );

    const newTotalRefunded = alreadyRefunded + requestedAmount;
    const isFullRefund = newTotalRefunded >= Number(payment.amount_paise);
    const nextPaymentStatus = isFullRefund ? 'refunded' : 'partially_refunded';

    await client.query('UPDATE payments SET status = $2 WHERE id = $1', [
      paymentId,
      nextPaymentStatus,
    ]);

    const orderRow = await orderRepo.findOrderById(payment.order_id, client, { lock: true });
    await client.query(
      `UPDATE orders
       SET payment_status = $2,
           status = CASE WHEN $3 THEN 'refunded' ELSE status END
       WHERE id = $1`,
      [payment.order_id, nextPaymentStatus, isFullRefund],
    );

    if (isFullRefund && restock && orderRow && orderRow.status !== 'cancelled') {
      const items = await orderRepo.getOrderItems(payment.order_id, client);
      await restockOrderInventory(
        client,
        items,
        payment.order_id,
        'order_refund_restock',
        actor.id,
      );
    }

    let recipientEmail = orderRow?.guest_email || null;
    if (!recipientEmail && orderRow?.user_id) {
      const userRes = await client.query('SELECT email FROM users WHERE id = $1', [
        orderRow.user_id,
      ]);
      recipientEmail = userRes.rows[0]?.email || null;
    }

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'payment.refunded',
        entityType: 'refund',
        entityId: rfRes.rows[0].id,
        afterState: {
          paymentId,
          orderId: payment.order_id,
          amountPaise: requestedAmount,
          isFullRefund,
        },
        ...reqMeta,
      },
      client,
    );

    return {
      refund: rfRes.rows[0],
      orderRow,
      recipientEmail,
    };
  });

  if (refundResult.orderRow) {
    await notifyRefundUpdated({
      userId: refundResult.orderRow.user_id,
      email: refundResult.recipientEmail,
      orderNumber: refundResult.orderRow.order_number,
      amountPaise: refundResult.refund.amount_paise,
      status: refundResult.refund.status,
    });
  }

  return refundResult.refund;
}
