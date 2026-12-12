import { AppError } from "../utils/AppError.js";
import { toPaise, toRupees } from "../utils/money.js";
import { recordAuditLog } from "./auditService.js";
import * as couponRepo from "../repositories/couponRepository.js";
import { normalizeCouponInput } from "../validators/couponValidator.js";

export function computeDiscountPaise(couponRow, subtotalPaise) {
  if (!couponRow || subtotalPaise <= 0) return 0;

  let discount = 0;
  if (couponRow.discount_type === "percentage") {
    discount = Math.round((subtotalPaise * Number(couponRow.discount_value)) / 100);
  } else {
    discount = Math.round(Number(couponRow.discount_value));
  }

  if (couponRow.max_discount_paise !== null && couponRow.max_discount_paise !== undefined) {
    discount = Math.min(discount, Number(couponRow.max_discount_paise));
  }

  return Math.max(0, Math.min(discount, subtotalPaise));
}

export async function validateAndCalculateCoupon(
  { code, couponId, subtotalPaise, userId = null, guestEmail = null },
  dbClient = null,
  { lock = false } = {}
) {
  const couponRow = couponId
    ? await couponRepo.findCouponById(couponId, dbClient, { lock })
    : await couponRepo.findCouponByCode(code, dbClient, { lock });

  if (!couponRow) {
    throw AppError.notFound("Coupon code is invalid", "COUPON_NOT_FOUND");
  }

  if (!couponRow.is_active) {
    throw AppError.badRequest("Coupon is currently inactive", "COUPON_INACTIVE");
  }

  const now = new Date();
  if (couponRow.starts_at && new Date(couponRow.starts_at) > now) {
    throw AppError.badRequest("Coupon is not yet active", "COUPON_NOT_STARTED");
  }

  if (couponRow.expires_at && new Date(couponRow.expires_at) <= now) {
    throw AppError.badRequest("Coupon has expired", "COUPON_EXPIRED");
  }

  if (
    couponRow.usage_limit !== null &&
    Number(couponRow.usage_count) >= Number(couponRow.usage_limit)
  ) {
    throw AppError.badRequest("Coupon usage limit has been reached", "COUPON_USAGE_EXCEEDED");
  }

  if (userId || guestEmail) {
    const userUsage = await couponRepo.countCouponUsageForActor(
      couponRow.id,
      { userId, guestEmail },
      dbClient
    );
    if (userUsage >= Number(couponRow.per_user_limit)) {
      throw AppError.badRequest(
        "You have already used this coupon the maximum number of times",
        "COUPON_USER_LIMIT_EXCEEDED"
      );
    }
  }

  const minOrderPaise = Number(couponRow.min_order_paise || 0);
  if (subtotalPaise < minOrderPaise) {
    throw AppError.badRequest(
      `Minimum order amount of INR ${toRupees(minOrderPaise).toFixed(2)} is required for coupon ${couponRow.code}`,
      "COUPON_MIN_ORDER_NOT_MET"
    );
  }

  const discountPaise = computeDiscountPaise(couponRow, subtotalPaise);

  return {
    coupon: couponRepo.mapCouponRow(couponRow),
    couponRow,
    discountPaise,
    discount: toRupees(discountPaise),
  };
}

export async function previewCouponForRequest(input, user = null) {
  const subtotalPaise =
    input.subtotalPaise !== undefined
      ? input.subtotalPaise
      : input.subtotal !== undefined
        ? toPaise(input.subtotal)
        : 0;

  const result = await validateAndCalculateCoupon({
    code: input.code,
    subtotalPaise,
    userId: user?.id || null,
  });

  return {
    valid: true,
    coupon: result.coupon,
    discountPaise: result.discountPaise,
    discount: result.discount,
  };
}

export async function listCouponsAdmin(options) {
  return couponRepo.listCoupons(options);
}

export async function createCouponAdmin(rawInput, actor, reqMeta) {
  const input = normalizeCouponInput(rawInput);
  const created = await couponRepo.createCoupon(input);
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "coupon.created",
    entityType: "coupon",
    entityId: created.id,
    afterState: created,
    ...reqMeta,
  });
  return created;
}

export async function updateCouponAdmin(id, rawInput, actor, reqMeta) {
  const existing = await couponRepo.findCouponById(id);
  if (!existing) {
    throw AppError.notFound("Coupon not found", "COUPON_NOT_FOUND");
  }
  const input = normalizeCouponInput(rawInput);
  const nextType = input.discountType ?? existing.discount_type;
  const nextVal = input.discountValue ?? Number(existing.discount_value);
  if (nextType === "percentage" && nextVal > 100) {
    throw AppError.badRequest("Percentage discount cannot exceed 100", "INVALID_COUPON_VALUE");
  }

  const updated = await couponRepo.updateCoupon(id, input);
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "coupon.updated",
    entityType: "coupon",
    entityId: id,
    beforeState: couponRepo.mapCouponRow(existing),
    afterState: updated,
    ...reqMeta,
  });
  return updated;
}

export async function deleteCouponAdmin(id, actor, reqMeta) {
  const deleted = await couponRepo.deleteCoupon(id);
  if (!deleted) {
    throw AppError.notFound("Coupon not found", "COUPON_NOT_FOUND");
  }
  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    action: "coupon.deleted",
    entityType: "coupon",
    entityId: id,
    ...reqMeta,
  });
  return { id };
}
