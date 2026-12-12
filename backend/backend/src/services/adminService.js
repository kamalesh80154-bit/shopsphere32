import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { publicCache } from '../utils/cache.js';
import { recordAuditLog } from './auditService.js';
import { notifyOrderStatusUpdated } from './notificationService.js';
import * as adminRepo from '../repositories/adminRepository.js';
import { releaseCouponUsageForOrder } from '../repositories/couponRepository.js';
import * as inventoryRepo from '../repositories/inventoryRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import { recalculateProductRating } from '../repositories/reviewRepository.js';

export async function getDashboard() {
  return adminRepo.getDashboardStats();
}

export async function listInventory(options) {
  return inventoryRepo.listInventory(options);
}

export async function adjustInventory(inventoryId, input, actor, reqMeta) {
  const updated = await withTransaction(async (client) => {
    const res = await client.query('SELECT * FROM inventory WHERE id = $1 FOR UPDATE', [
      inventoryId,
    ]);
    if (res.rowCount === 0) {
      throw AppError.notFound('Inventory record not found', 'INVENTORY_NOT_FOUND');
    }
    const inv = res.rows[0];

    let nextOnHand = Number(inv.quantity_on_hand);
    if (input.quantityOnHand !== undefined) {
      nextOnHand = input.quantityOnHand;
    } else if (input.delta !== undefined) {
      nextOnHand = nextOnHand + input.delta;
    }

    if (nextOnHand < 0) {
      throw AppError.badRequest('Quantity on hand cannot be negative', 'NEGATIVE_STOCK');
    }
    if (nextOnHand < Number(inv.quantity_reserved)) {
      throw AppError.conflict(
        `Cannot reduce stock below currently reserved quantity (${inv.quantity_reserved})`,
        'BELOW_RESERVED_STOCK',
      );
    }

    const nextThreshold = input.lowStockThreshold ?? inv.low_stock_threshold;
    const deltaOnHand = nextOnHand - Number(inv.quantity_on_hand);

    const updRes = await client.query(
      `UPDATE inventory
       SET quantity_on_hand = $2, low_stock_threshold = $3
       WHERE id = $1
       RETURNING *`,
      [inventoryId, nextOnHand, nextThreshold],
    );

    if (deltaOnHand !== 0) {
      await client.query(
        `INSERT INTO inventory_movements
          (inventory_id, product_id, variant_id, delta_on_hand, delta_reserved, reason, notes, actor_user_id)
         VALUES ($1, $2, $3, $4, 0, $5, $6, $7)`,
        [
          inventoryId,
          inv.product_id,
          inv.variant_id,
          deltaOnHand,
          input.reason,
          input.notes ?? null,
          actor.id,
        ],
      );
    }

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'inventory.adjusted',
        entityType: 'inventory',
        entityId: inventoryId,
        beforeState: {
          quantityOnHand: inv.quantity_on_hand,
          lowStockThreshold: inv.low_stock_threshold,
        },
        afterState: {
          quantityOnHand: nextOnHand,
          lowStockThreshold: nextThreshold,
          notes: input.notes ?? null,
        },
        ...reqMeta,
      },
      client,
    );

    return updRes.rows[0];
  });

  publicCache.invalidatePrefix('products:');
  return {
    id: updated.id,
    productId: updated.product_id,
    variantId: updated.variant_id,
    quantityOnHand: updated.quantity_on_hand,
    quantityReserved: updated.quantity_reserved,
    availableStock: updated.quantity_on_hand - updated.quantity_reserved,
    lowStockThreshold: updated.low_stock_threshold,
    updatedAt: updated.updated_at,
  };
}

export async function listOrders(options) {
  return adminRepo.listOrdersAdmin(options);
}

export async function getOrderDetail(orderId) {
  const detail = await orderRepo.getOrderDetail(orderId);
  if (!detail) {
    throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  }
  return detail;
}

const ALLOWED_ORDER_TRANSITIONS = {
  pending_payment: ['cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  refunded: [],
};

export async function updateOrderStatus(orderId, { status, reason }, actor, reqMeta) {
  const updated = await withTransaction(async (client) => {
    const order = await orderRepo.findOrderById(orderId, client, { lock: true });
    if (!order) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    if (order.status === status) {
      return { order, email: null, changed: false };
    }

    const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(status)) {
      throw AppError.conflict(
        `Invalid order status transition from "${order.status}" to "${status}"`,
        'INVALID_ORDER_STATUS_TRANSITION',
      );
    }

    const items = await orderRepo.getOrderItems(order.id, client);
    if (status === 'cancelled') {
      if (order.status === 'pending_payment') {
        await inventoryRepo.releaseReservedInventory(
          client,
          items,
          order.id,
          'admin_cancelled_release',
          actor.id,
        );
        await releaseCouponUsageForOrder(client, order.id);
      } else {
        await inventoryRepo.restockOrderInventory(
          client,
          items,
          order.id,
          'admin_cancelled_restock',
          actor.id,
        );
      }
      await client.query("UPDATE shipments SET status = 'cancelled' WHERE order_id = $1", [
        order.id,
      ]);
    }

    await client.query(
      `UPDATE orders
       SET status = $2::varchar,
           payment_status = CASE WHEN $2::varchar='delivered' AND payment_method='cod' AND payment_status='pending' THEN 'paid' ELSE payment_status END,
           cancelled_at = CASE WHEN $2::varchar = 'cancelled' THEN NOW() ELSE cancelled_at END,
           cancellation_reason = CASE WHEN $2::varchar = 'cancelled' THEN COALESCE($3, 'Cancelled by admin') ELSE cancellation_reason END,
           reservation_expires_at = NULL
       WHERE id = $1`,
      [order.id, status, reason ?? null],
    );
    if (status === 'shipped' || status === 'delivered') {
      await client.query(
        `UPDATE shipments SET status=$2::varchar, shipped_at=COALESCE(shipped_at,NOW()),
       delivered_at=CASE WHEN $2::varchar='delivered' THEN COALESCE(delivered_at,NOW()) ELSE delivered_at END
       WHERE order_id=$1`,
        [order.id, status],
      );
    }

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'order.status_updated',
        entityType: 'order',
        entityId: order.id,
        beforeState: { status: order.status },
        afterState: { status, reason: reason ?? null },
        ...reqMeta,
      },
      client,
    );

    let email = order.guest_email;
    if (!email && order.user_id) {
      const uRes = await client.query('SELECT email FROM users WHERE id = $1', [order.user_id]);
      email = uRes.rows[0]?.email || null;
    }

    return { order, email, changed: true };
  });

  if (updated.changed) {
    await notifyOrderStatusUpdated({
      userId: updated.order.user_id,
      email: updated.email,
      orderNumber: updated.order.order_number,
      status,
    });
  }

  return orderRepo.getOrderDetail(orderId);
}

export async function updateOrderShipment(orderId, input, actor, reqMeta) {
  const result = await withTransaction(async (client) => {
    const order = await orderRepo.findOrderById(orderId, client, { lock: true });
    if (!order) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }
    if (order.status === 'pending_payment' || order.status === 'cancelled') {
      throw AppError.conflict(
        `Cannot update shipment while order is in status "${order.status}"`,
        'ORDER_NOT_SHIPPABLE',
      );
    }

    const shipRes = await client.query('SELECT * FROM shipments WHERE order_id = $1 FOR UPDATE', [
      orderId,
    ]);
    const existingShip = shipRes.rows[0];
    if (!existingShip) {
      throw AppError.notFound('Shipment record not found', 'SHIPMENT_NOT_FOUND');
    }

    const sets = [];
    const params = [existingShip.id];
    let idx = 2;

    if (input.carrier !== undefined) {
      sets.push(`carrier = $${idx++}`);
      params.push(input.carrier);
    }
    if (input.trackingNumber !== undefined) {
      sets.push(`tracking_number = $${idx++}`);
      params.push(input.trackingNumber);
    }
    if (input.trackingUrl !== undefined) {
      sets.push(`tracking_url = $${idx++}`);
      params.push(input.trackingUrl);
    }
    if (input.estimatedDeliveryAt !== undefined) {
      sets.push(`estimated_delivery_at = $${idx++}`);
      params.push(input.estimatedDeliveryAt);
    }
    if (input.notes !== undefined) {
      sets.push(`notes = $${idx++}`);
      params.push(input.notes);
    }
    if (input.status !== undefined) {
      sets.push(`status = $${idx++}`);
      params.push(input.status);
      if (input.status === 'shipped' && !existingShip.shipped_at) {
        sets.push('shipped_at = NOW()');
      }
      if (input.status === 'delivered' && !existingShip.delivered_at) {
        sets.push('delivered_at = NOW()');
        if (!existingShip.shipped_at) {
          sets.push('shipped_at = NOW()');
        }
      }
    }

    const updShip = await client.query(
      `UPDATE shipments SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
      params,
    );

    if (input.status === 'shipped' && ['confirmed', 'processing'].includes(order.status)) {
      await client.query("UPDATE orders SET status = 'shipped' WHERE id = $1", [order.id]);
    } else if (input.status === 'delivered') {
      await client.query(
        `UPDATE orders
         SET status = 'delivered',
             payment_status = CASE WHEN payment_method = 'cod' AND payment_status = 'pending' THEN 'paid' ELSE payment_status END
         WHERE id = $1`,
        [order.id],
      );
    }

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'shipment.updated',
        entityType: 'shipment',
        entityId: existingShip.id,
        beforeState: { status: existingShip.status, trackingNumber: existingShip.tracking_number },
        afterState: input,
        ...reqMeta,
      },
      client,
    );

    let email = order.guest_email;
    if (!email && order.user_id) {
      const uRes = await client.query('SELECT email FROM users WHERE id = $1', [order.user_id]);
      email = uRes.rows[0]?.email || null;
    }

    return { order, email, shipment: updShip.rows[0] };
  });

  if (input.status) {
    await notifyOrderStatusUpdated({
      userId: result.order.user_id,
      email: result.email,
      orderNumber: result.order.order_number,
      status: input.status,
      trackingNumber: result.shipment.tracking_number,
    });
  }

  return orderRepo.getOrderDetail(orderId);
}

export async function listCustomers(options) {
  return adminRepo.listCustomersAdmin(options);
}

export async function getCustomerDetail(id) {
  const customer = await adminRepo.getCustomerDetailAdmin(id);
  if (!customer) {
    throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  }
  return customer;
}

export async function updateCustomer(id, input, actor, reqMeta) {
  if (id === actor.id && (input.isActive === false || (input.role && input.role !== 'admin'))) {
    throw AppError.badRequest(
      'Admins cannot deactivate or demote their own account via customer management',
      'SELF_MODIFICATION_BLOCKED',
    );
  }
  const updated = await adminRepo.updateCustomerAdmin(id, input);
  if (!updated) {
    throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  }
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'customer.updated_by_admin',
    entityType: 'user',
    entityId: id,
    afterState: input,
    ...reqMeta,
  });
  return updated;
}

export async function listReviews(options) {
  return adminRepo.listReviewsAdmin(options);
}

export async function moderateReview(reviewId, status, actor, reqMeta) {
  const updated = await withTransaction(async (client) => {
    const res = await client.query('UPDATE reviews SET status = $2 WHERE id = $1 RETURNING *', [
      reviewId,
      status,
    ]);
    if (res.rowCount === 0) {
      throw AppError.notFound('Review not found', 'REVIEW_NOT_FOUND');
    }
    await recalculateProductRating(client, res.rows[0].product_id);
    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'review.moderated',
        entityType: 'review',
        entityId: reviewId,
        afterState: { status },
        ...reqMeta,
      },
      client,
    );
    return res.rows[0];
  });
  publicCache.invalidatePrefix('products:');
  return updated;
}

export async function listPayments(options) {
  return adminRepo.listPaymentsAdmin(options);
}

export async function listRefunds(options) {
  return adminRepo.listRefundsAdmin(options);
}

export async function getSalesReport(options) {
  return adminRepo.getSalesReport(options);
}

export async function getRevenueReport(options) {
  return adminRepo.getRevenueReport(options);
}

export async function listAuditLogs(options) {
  return adminRepo.listAuditLogs(options);
}
