import { getConfig } from '../config/env.js';
import { query, withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { generateOrderNumber, hashToken } from '../utils/crypto.js';
import { toRupees } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';
import { validateAndCalculateCoupon } from './couponService.js';
import { notifyOrderPlaced, notifyOrderStatusUpdated } from './notificationService.js';
import { createPaymentOrder } from './paymentService.js';
import { computeOrderPricing } from './pricingService.js';
import { validateDeliveryAddress } from './shippingService.js';
import {
  clearCartItems,
  findActiveCartByGuestHash,
  findActiveCartByUserId,
  getCartItemsDetailed,
  markCartConverted,
} from '../repositories/cartRepository.js';
import { recordCouponUsage, releaseCouponUsageForOrder } from '../repositories/couponRepository.js';
import { findAddressByIdForUser } from '../repositories/customerRepository.js';
import {
  commitReservedInventory,
  releaseReservedInventory,
  reserveInventoryForOrder,
  restockOrderInventory,
} from '../repositories/inventoryRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';

export async function checkoutOrder({
  user = null,
  guestCartToken = null,
  input,
  idempotencyKey = null,
  reqMeta = {},
}) {
  const config = getConfig();
  if (
    input.paymentMethod === 'razorpay' &&
    !config.isTest &&
    (!config.payment.razorpay.isConfigured ||
      !config.payment.razorpay.keyId.startsWith('rzp_test_'))
  ) {
    throw AppError.serviceUnavailable(
      'Test checkout unavailable',
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
    );
  }
  const effectiveIdemKey = idempotencyKey || input.idempotencyKey || null;

  if (!user && !input.guestEmail) {
    throw AppError.unauthorized(
      'Authentication or guestEmail is required to complete checkout',
      'IDENTITY_REQUIRED',
    );
  }

  const actorKey = user ? user.id : input.guestEmail.toLowerCase();

  if (effectiveIdemKey) {
    const existingOrder = await orderRepo.findOrderByIdempotencyKey(actorKey, effectiveIdemKey);
    if (existingOrder) {
      const detail = await orderRepo.getOrderDetail(existingOrder.id);
      return {
        order: detail,
        paymentSession: detail.payments?.[0] || null,
        idempotentReplay: true,
      };
    }
  }

  let shippingAddress;
  if (input.addressId) {
    if (!user) {
      throw AppError.unauthorized(
        'Saved addresses require authentication',
        'AUTHENTICATION_REQUIRED',
      );
    }
    const savedAddr = await findAddressByIdForUser(input.addressId, user.id);
    if (!savedAddr) {
      throw AppError.notFound('Selected delivery address not found', 'ADDRESS_NOT_FOUND');
    }
    shippingAddress = {
      recipientName: savedAddr.recipientName,
      phone: savedAddr.phone,
      line1: savedAddr.line1,
      line2: savedAddr.line2,
      city: savedAddr.city,
      state: savedAddr.state,
      postalCode: savedAddr.postalCode,
      country: savedAddr.country,
    };
  } else {
    shippingAddress = input.shippingAddress;
  }

  const addrCheck = validateDeliveryAddress(shippingAddress);
  if (!addrCheck.valid) {
    throw AppError.unprocessable(addrCheck.message, 'INVALID_DELIVERY_ADDRESS');
  }

  const createdOrder = await withTransaction(async (client) => {
    const cart = user
      ? await findActiveCartByUserId(user.id, client)
      : guestCartToken
        ? await findActiveCartByGuestHash(hashToken(guestCartToken), client)
        : null;

    if (!cart) {
      throw AppError.badRequest('Shopping cart is empty', 'CART_EMPTY');
    }

    await client.query('SELECT id FROM carts WHERE id = $1 FOR UPDATE', [cart.id]);

    const cartRows = await getCartItemsDetailed(cart.id, client);
    if (cartRows.length === 0) {
      throw AppError.badRequest('Shopping cart is empty', 'CART_EMPTY');
    }

    const lineItems = cartRows.map((row) => {
      if (!row.product_is_active || row.product_status !== 'active') {
        throw AppError.conflict(
          `Product "${row.product_name}" is no longer available`,
          'PRODUCT_UNAVAILABLE',
        );
      }
      if (row.variant_id && !row.variant_is_active) {
        throw AppError.conflict(
          `Variant "${row.variant_title}" of "${row.product_name}" is no longer available`,
          'VARIANT_UNAVAILABLE',
        );
      }
      const unitPricePaise = Number(row.variant_price_paise ?? row.product_price_paise);
      return {
        productId: row.product_id,
        variantId: row.variant_id,
        productName: row.product_name,
        variantTitle: row.variant_title,
        sku: row.variant_sku || row.product_sku,
        imageUrl: row.image_url,
        unitPricePaise,
        taxRateBps: Number(row.tax_rate_bps),
        quantity: row.quantity,
      };
    });

    const preliminarySubtotalPaise = lineItems.reduce(
      (sum, item) => sum + item.unitPricePaise * item.quantity,
      0,
    );

    let appliedCoupon = null;
    let discountPaise = 0;

    if (input.couponCode) {
      const couponResult = await validateAndCalculateCoupon(
        {
          code: input.couponCode,
          subtotalPaise: preliminarySubtotalPaise,
          userId: user?.id || null,
          guestEmail: user ? null : input.guestEmail,
        },
        client,
        { lock: true },
      );
      appliedCoupon = couponResult.coupon;
      discountPaise = couponResult.discountPaise;
    } else if (cart.coupon_id) {
      const couponResult = await validateAndCalculateCoupon(
        {
          couponId: cart.coupon_id,
          subtotalPaise: preliminarySubtotalPaise,
          userId: user?.id || null,
          guestEmail: user ? null : input.guestEmail,
        },
        client,
        { lock: true },
      );
      appliedCoupon = couponResult.coupon;
      discountPaise = couponResult.discountPaise;
    }

    const pricing = computeOrderPricing({
      items: lineItems,
      discountPaise,
      shippingMethod: input.shippingMethod,
      postalCode: shippingAddress.postalCode,
      country: shippingAddress.country,
    });

    if (input.expectedTotalPaise !== undefined && pricing.totalPaise !== input.expectedTotalPaise) {
      throw AppError.conflict(
        'Your total has changed. Review the updated cart before placing your order.',
        'CART_TOTAL_CHANGED',
      );
    }
    const isCod = input.paymentMethod === 'cod';
    const initialStatus = isCod ? 'confirmed' : 'pending_payment';
    const reservationExpiresAt = isCod
      ? null
      : new Date(Date.now() + config.commerce.reservationTtlMinutes * 60 * 1000);
    const orderNumber = generateOrderNumber();

    const orderRes = await client.query(
      `INSERT INTO orders
        (order_number, user_id, guest_email, idempotency_key, status, payment_status, payment_method, currency,
         subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise, coupon_id, coupon_code_snapshot,
         shipping_address_snapshot, notes, reservation_expires_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17)
       RETURNING *`,
      [
        orderNumber,
        user?.id || null,
        user ? null : input.guestEmail,
        effectiveIdemKey,
        initialStatus,
        input.paymentMethod,
        config.commerce.currency,
        pricing.subtotalPaise,
        pricing.discountPaise,
        pricing.shippingPaise,
        pricing.taxPaise,
        pricing.totalPaise,
        appliedCoupon?.id || null,
        appliedCoupon?.code || null,
        JSON.stringify(shippingAddress),
        input.notes ?? null,
        reservationExpiresAt,
      ],
    );

    const order = orderRes.rows[0];

    for (const item of pricing.items) {
      await client.query(
        `INSERT INTO order_items
          (order_id, product_id, variant_id, product_name_snapshot, variant_title_snapshot, sku_snapshot,
           image_url_snapshot, unit_price_paise, tax_rate_bps, tax_paise, quantity, line_total_paise)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          order.id,
          item.productId,
          item.variantId,
          item.productName,
          item.variantTitle ?? null,
          item.sku,
          item.imageUrl ?? null,
          item.unitPricePaise,
          item.taxRateBps,
          item.taxPaise,
          item.quantity,
          item.lineTotalPaise,
        ],
      );
    }

    await reserveInventoryForOrder(client, pricing.items, order.id, user?.id || null);

    if (isCod) {
      await commitReservedInventory(client, pricing.items, order.id, user?.id || null);
      await clearCartItems(cart.id, client);
      await markCartConverted(cart.id, client);
    }

    if (appliedCoupon) {
      await recordCouponUsage(client, {
        couponId: appliedCoupon.id,
        userId: user?.id || null,
        guestEmail: user ? null : input.guestEmail,
        orderId: order.id,
        discountPaise: pricing.discountPaise,
      });
    }

    await client.query(
      `INSERT INTO shipments
        (order_id, shipping_method, shipping_cost_paise, status, estimated_delivery_at)
       VALUES ($1, $2, $3, 'pending', $4)`,
      [
        order.id,
        input.shippingMethod,
        pricing.shippingPaise,
        pricing.shippingQuote.estimatedDeliveryAt,
      ],
    );

    await recordAuditLog(
      {
        actorUserId: user?.id || null,
        actorRole: user?.role || 'guest',
        action: 'order.created',
        entityType: 'order',
        entityId: order.id,
        afterState: {
          orderNumber: order.order_number,
          totalPaise: Number(order.total_paise),
          paymentMethod: input.paymentMethod,
        },
        ...reqMeta,
      },
      client,
    );

    return order;
  });

  let paymentSession = null;
  if (createdOrder.payment_method === 'razorpay') {
    paymentSession = await createPaymentOrder({
      orderId: createdOrder.id,
      userId: user?.id || null,
      idempotencyKey: effectiveIdemKey ? `pay_${effectiveIdemKey}` : null,
    });
  }

  const recipientEmail = user?.email || input.guestEmail;
  await notifyOrderPlaced({
    userId: user?.id || null,
    email: recipientEmail,
    orderNumber: createdOrder.order_number,
    totalPaise: createdOrder.total_paise,
  });

  const detail = await orderRepo.getOrderDetail(createdOrder.id);
  return {
    order: detail,
    paymentSession,
    idempotentReplay: false,
  };
}

export async function listMyOrders(userId, queryParams) {
  return orderRepo.listOrdersForUser(userId, queryParams);
}

export async function getOrderForUser(orderId, user) {
  const detail = await orderRepo.getOrderDetail(orderId);
  if (!detail) {
    throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  }
  const isStaff = user.role === 'admin' || user.role === 'staff';
  if (!isStaff && detail.userId !== user.id) {
    throw AppError.forbidden('You do not have access to this order', 'FORBIDDEN_ORDER_ACCESS');
  }
  return detail;
}

export async function getOrderTrackingForUser(orderId, user) {
  const detail = await getOrderForUser(orderId, user);
  return {
    orderId: detail.id,
    orderNumber: detail.orderNumber,
    orderStatus: detail.status,
    shipment: detail.shipment,
  };
}

export async function getOrderInvoiceForUser(orderId, user) {
  const detail = await getOrderForUser(orderId, user);
  return {
    invoiceNumber: `INV-${detail.orderNumber}`,
    issuedAt: detail.createdAt,
    orderNumber: detail.orderNumber,
    orderStatus: detail.status,
    paymentStatus: detail.paymentStatus,
    currency: detail.currency,
    shippingAddress: detail.shippingAddress,
    lineItems: detail.items.map((item) => ({
      productName: item.productName,
      variantTitle: item.variantTitle,
      sku: item.sku,
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      unitPrice: item.unitPrice,
      taxRateBps: item.taxRateBps,
      taxPaise: item.taxPaise,
      lineTotalPaise: item.lineTotalPaise,
      lineTotal: item.lineTotal,
    })),
    summary: {
      subtotalPaise: detail.subtotalPaise,
      subtotal: detail.subtotal,
      discountPaise: detail.discountPaise,
      discount: detail.discount,
      shippingPaise: detail.shippingPaise,
      shipping: detail.shipping,
      taxPaise: detail.taxPaise,
      tax: detail.tax,
      totalPaise: detail.totalPaise,
      total: detail.total,
    },
  };
}

export async function cancelOrderForUser(orderId, user, reason, reqMeta = {}) {
  const updated = await withTransaction(async (client) => {
    const order = await orderRepo.findOrderById(orderId, client, { lock: true });
    if (!order) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    const isStaff = user.role === 'admin' || user.role === 'staff';
    if (!isStaff && order.user_id !== user.id) {
      throw AppError.forbidden(
        'You do not have permission to cancel this order',
        'FORBIDDEN_ORDER_ACCESS',
      );
    }

    if (!['pending_payment', 'confirmed', 'processing'].includes(order.status)) {
      throw AppError.conflict(
        `Orders in status "${order.status}" cannot be cancelled`,
        'ORDER_NOT_CANCELLABLE',
      );
    }

    const items = await orderRepo.getOrderItems(order.id, client);
    if (order.status === 'pending_payment') {
      await releaseReservedInventory(client, items, order.id, 'order_cancelled_release', user.id);
      await releaseCouponUsageForOrder(client, order.id);
    } else {
      await restockOrderInventory(client, items, order.id, 'order_cancelled_restock', user.id);
    }

    await client.query(
      `UPDATE orders
       SET status = 'cancelled',
           cancelled_at = NOW(),
           cancellation_reason = $2,
           reservation_expires_at = NULL
       WHERE id = $1`,
      [order.id, reason],
    );

    await client.query("UPDATE shipments SET status = 'cancelled' WHERE order_id = $1", [order.id]);

    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: 'order.cancelled',
        entityType: 'order',
        entityId: order.id,
        beforeState: { status: order.status },
        afterState: { status: 'cancelled', reason },
        ...reqMeta,
      },
      client,
    );

    let email = order.guest_email;
    if (!email && order.user_id) {
      const uRes = await client.query('SELECT email FROM users WHERE id = $1', [order.user_id]);
      email = uRes.rows[0]?.email || null;
    }

    return { order, email };
  });

  await notifyOrderStatusUpdated({
    userId: updated.order.user_id,
    email: updated.email,
    orderNumber: updated.order.order_number,
    status: 'cancelled',
  });

  return orderRepo.getOrderDetail(orderId);
}
