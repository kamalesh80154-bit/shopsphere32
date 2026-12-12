import nodemailer from "nodemailer";
import { getConfig } from "../config/env.js";
import { logger } from "../utils/logger.js";

let transporter = null;
const devOutbox = [];

function getTransporter() {
  if (transporter) return transporter;
  const config = getConfig();

  if (config.email.isConfigured) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: {
        user: config.email.user,
        pass: config.email.pass,
      },
    });
  } else {
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return transporter;
}

export function resetEmailTransporter() {
  transporter = null;
  devOutbox.length = 0;
}

export function getDevEmailOutbox() {
  return [...devOutbox];
}

export async function sendEmail({ to, subject, html, text }) {
  const config = getConfig();
  const mailOptions = {
    from: config.email.from,
    to,
    subject,
    text,
    html,
  };

  try {
    const info = await getTransporter().sendMail(mailOptions);
    if (!config.email.isConfigured) {
      devOutbox.push({
        to,
        subject,
        text,
        sentAt: new Date().toISOString(),
        messageId: info.messageId,
      });
      if (devOutbox.length > 100) devOutbox.shift();
      logger.info("Development email preview captured", { to, subject, messageId: info.messageId });
    }
    return { delivered: config.email.isConfigured, messageId: info.messageId };
  } catch (err) {
    logger.error("Failed to send email", { to, subject, error: err.message });
    return { delivered: false, error: err.message };
  }
}

export async function sendWelcomeEmail({ to, fullName }) {
  return sendEmail({
    to,
    subject: "Welcome to ShopSphere",
    text: `Hi ${fullName}, welcome to ShopSphere! Your account is ready.`,
    html: `<p>Hi <strong>${fullName}</strong>,</p><p>Welcome to ShopSphere! Your account is now active.</p>`,
  });
}

export async function sendVerificationEmail({ to, fullName, verificationToken }) {
  const config = getConfig();
  const verifyUrl = `${config.cors.primaryOrigin}/verify-email?token=${encodeURIComponent(verificationToken)}`;
  return sendEmail({
    to,
    subject: "Verify your ShopSphere email address",
    text: `Hi ${fullName}, please verify your email using this token: ${verificationToken} or link: ${verifyUrl}`,
    html: `<p>Hi <strong>${fullName}</strong>,</p><p>Verify your email address by visiting <a href="${verifyUrl}">Verify Email</a>.</p><p>Token: <code>${verificationToken}</code></p>`,
  });
}

export async function sendPasswordResetEmail({ to, fullName, resetToken }) {
  const config = getConfig();
  const resetUrl = `${config.cors.primaryOrigin}/reset-password?token=${encodeURIComponent(resetToken)}`;
  return sendEmail({
    to,
    subject: "Reset your ShopSphere password",
    text: `Hi ${fullName}, use this password reset token within 60 minutes: ${resetToken}\nLink: ${resetUrl}`,
    html: `<p>Hi <strong>${fullName}</strong>,</p><p>Click <a href="${resetUrl}">Reset Password</a> within 60 minutes, or use token: <code>${resetToken}</code>.</p>`,
  });
}

export async function sendOrderConfirmationEmail({ to, orderNumber, totalFormatted }) {
  return sendEmail({
    to,
    subject: `Order Confirmed — ${orderNumber}`,
    text: `Thank you! Your order ${orderNumber} for ${totalFormatted} has been received.`,
    html: `<p>Thank you for shopping with ShopSphere! Your order <strong>${orderNumber}</strong> (${totalFormatted}) has been received.</p>`,
  });
}

export async function sendPaymentConfirmationEmail({ to, orderNumber, amountFormatted, paymentId }) {
  return sendEmail({
    to,
    subject: `Payment Received for ${orderNumber}`,
    text: `Payment of ${amountFormatted} (Ref: ${paymentId}) succeeded for order ${orderNumber}.`,
    html: `<p>Your payment of <strong>${amountFormatted}</strong> (Ref: <code>${paymentId}</code>) for order <strong>${orderNumber}</strong> is confirmed.</p>`,
  });
}

export async function sendOrderStatusUpdateEmail({ to, orderNumber, status, trackingNumber }) {
  const trackingLine = trackingNumber ? ` Tracking number: ${trackingNumber}.` : "";
  return sendEmail({
    to,
    subject: `Order ${orderNumber} Status Updated: ${status}`,
    text: `Your order ${orderNumber} is now ${status}.${trackingLine}`,
    html: `<p>Your order <strong>${orderNumber}</strong> is now <strong>${status}</strong>.${trackingLine}</p>`,
  });
}

export async function sendRefundUpdateEmail({ to, orderNumber, amountFormatted, status }) {
  return sendEmail({
    to,
    subject: `Refund ${status} for Order ${orderNumber}`,
    text: `A refund of ${amountFormatted} for order ${orderNumber} is ${status}.`,
    html: `<p>A refund of <strong>${amountFormatted}</strong> for order <strong>${orderNumber}</strong> is <strong>${status}</strong>.</p>`,
  });
}
