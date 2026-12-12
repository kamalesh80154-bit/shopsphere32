import { query } from "../config/database.js";
import { toRupees } from "../utils/money.js";
import {
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  sendPaymentConfirmationEmail,
  sendRefundUpdateEmail,
} from "./emailService.js";

function formatInr(paise) {
  return `INR ${toRupees(paise).toFixed(2)}`;
}

export async function createInAppNotification(
  { userId, type, title, message, metadata = {} },
  dbClient = null
) {
  if (!userId) return null;
  const executor = dbClient || { query };
  const res = await executor.query(
    `INSERT INTO notifications (user_id, type, channel, title, message, metadata, sent_at)
     VALUES ($1, $2, 'in_app', $3, $4, $5::jsonb, NOW())
     RETURNING id, user_id, type, title, message, metadata, is_read, created_at`,
    [userId, type, title, message, JSON.stringify(metadata)]
  );
  return res.rows[0];
}

export async function notifyOrderPlaced({ userId, email, orderNumber, totalPaise }) {
  const totalFormatted = formatInr(totalPaise);
  if (userId) {
    await createInAppNotification({
      userId,
      type: "order_placed",
      title: `Order ${orderNumber} placed`,
      message: `Your order ${orderNumber} (${totalFormatted}) has been created.`,
      metadata: { orderNumber, totalPaise },
    }).catch(() => {});
  }
  if (email) {
    await sendOrderConfirmationEmail({ to: email, orderNumber, totalFormatted });
  }
}

export async function notifyPaymentConfirmed({ userId, email, orderNumber, amountPaise, paymentId }) {
  const amountFormatted = formatInr(amountPaise);
  if (userId) {
    await createInAppNotification({
      userId,
      type: "payment_confirmed",
      title: `Payment confirmed for ${orderNumber}`,
      message: `Payment of ${amountFormatted} succeeded.`,
      metadata: { orderNumber, amountPaise, paymentId },
    }).catch(() => {});
  }
  if (email) {
    await sendPaymentConfirmationEmail({
      to: email,
      orderNumber,
      amountFormatted,
      paymentId,
    });
  }
}

export async function notifyOrderStatusUpdated({ userId, email, orderNumber, status, trackingNumber }) {
  if (userId) {
    await createInAppNotification({
      userId,
      type: "order_status_updated",
      title: `Order ${orderNumber}: ${status}`,
      message: `Your order status is now ${status}.${trackingNumber ? ` Tracking: ${trackingNumber}` : ""}`,
      metadata: { orderNumber, status, trackingNumber: trackingNumber || null },
    }).catch(() => {});
  }
  if (email) {
    await sendOrderStatusUpdateEmail({ to: email, orderNumber, status, trackingNumber });
  }
}

export async function notifyRefundUpdated({ userId, email, orderNumber, amountPaise, status }) {
  const amountFormatted = formatInr(amountPaise);
  if (userId) {
    await createInAppNotification({
      userId,
      type: "refund_updated",
      title: `Refund ${status} for ${orderNumber}`,
      message: `Refund of ${amountFormatted} is ${status}.`,
      metadata: { orderNumber, amountPaise, status },
    }).catch(() => {});
  }
  if (email) {
    await sendRefundUpdateEmail({ to: email, orderNumber, amountFormatted, status });
  }
}
