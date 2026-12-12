import { withTransaction } from "../config/database.js";
import { getConfig } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { releaseCouponUsageForOrder } from "../repositories/couponRepository.js";
import { releaseReservedInventory } from "../repositories/inventoryRepository.js";
import { getOrderItems } from "../repositories/orderRepository.js";

export async function releaseExpiredReservations() {
  return withTransaction(async (client) => {
    const expiredOrdersRes = await client.query(
      `SELECT id, order_number
       FROM orders
       WHERE status = 'pending_payment'
         AND reservation_expires_at IS NOT NULL
         AND reservation_expires_at <= NOW()
       FOR UPDATE SKIP LOCKED`
    );

    let releasedOrders = 0;
    for (const row of expiredOrdersRes.rows) {
      const items = await getOrderItems(row.id, client);
      await releaseReservedInventory(client, items, row.id, "reservation_expired");
      await releaseCouponUsageForOrder(client, row.id);
      await client.query(
        `UPDATE orders
         SET status = 'cancelled',
             payment_status = CASE WHEN payment_status = 'pending' THEN 'failed' ELSE payment_status END,
             cancelled_at = NOW(),
             cancellation_reason = 'Payment reservation expired',
             reservation_expires_at = NULL
         WHERE id = $1`,
        [row.id]
      );
      await client.query("UPDATE shipments SET status = 'cancelled' WHERE order_id = $1", [row.id]);
      releasedOrders += 1;
    }

    const abandonedCartsRes = await client.query(
      `UPDATE carts
       SET status = 'abandoned'
       WHERE status = 'active'
         AND updated_at < NOW() - INTERVAL '7 days'`
    );

    return {
      releasedOrders,
      abandonedCartsMarked: abandonedCartsRes.rowCount,
    };
  });
}

let intervalHandle = null;

export function startBackgroundJobs() {
  const config = getConfig();
  if (!config.jobs.enabled || intervalHandle) {
    return;
  }

  intervalHandle = setInterval(async () => {
    try {
      const summary = await releaseExpiredReservations();
      if (summary.releasedOrders > 0 || summary.abandonedCartsMarked > 0) {
        logger.info("Background reservation cleanup run", summary);
      }
    } catch (err) {
      logger.error("Background reservation cleanup error", { message: err.message });
    }
  }, config.jobs.reservationCleanupIntervalMs);

  intervalHandle.unref?.();
}

export function stopBackgroundJobs() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
