import { query } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import * as reviewRepo from "../repositories/reviewRepository.js";

export async function listReviewsForProduct(idOrSlug, options) {
  const productId = await reviewRepo.resolveProductId(idOrSlug);
  if (!productId) {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }
  return reviewRepo.listProductReviews(productId, options);
}

export async function addReview(productId, user, input) {
  const prod = await query(
    "SELECT id, is_active, status FROM products WHERE id = $1",
    [productId]
  );
  if (prod.rowCount === 0 || !prod.rows[0].is_active || prod.rows[0].status !== "active") {
    throw AppError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const existing = await query(
    "SELECT id FROM reviews WHERE product_id = $1 AND user_id = $2",
    [productId, user.id]
  );
  if (existing.rowCount > 0) {
    throw AppError.conflict("You have already reviewed this product", "DUPLICATE_REVIEW");
  }

  const verifiedOrderId = await reviewRepo.findVerifiedPurchaseOrder(user.id, productId);

  return reviewRepo.createReview({
    productId,
    userId: user.id,
    orderId: verifiedOrderId,
    rating: input.rating,
    title: input.title,
    comment: input.comment,
    isVerifiedPurchase: Boolean(verifiedOrderId),
  });
}

export async function editReview(reviewId, user, input) {
  const existing = await reviewRepo.findReviewById(reviewId);
  if (!existing) {
    throw AppError.notFound("Review not found", "REVIEW_NOT_FOUND");
  }
  if (existing.user_id !== user.id && user.role !== "admin") {
    throw AppError.forbidden("You can only edit your own reviews", "FORBIDDEN_REVIEW_ACCESS");
  }

  const updated = await reviewRepo.updateReview(reviewId, existing.product_id, input);
  return {
    id: updated.id,
    productId: updated.product_id,
    userId: updated.user_id,
    authorName: existing.author_name,
    rating: Number(updated.rating),
    title: updated.title,
    comment: updated.comment,
    isVerifiedPurchase: updated.is_verified_purchase,
    status: updated.status,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
}

export async function removeReview(reviewId, user) {
  const existing = await reviewRepo.findReviewById(reviewId);
  if (!existing) {
    throw AppError.notFound("Review not found", "REVIEW_NOT_FOUND");
  }
  if (existing.user_id !== user.id && user.role !== "admin") {
    throw AppError.forbidden("You can only delete your own reviews", "FORBIDDEN_REVIEW_ACCESS");
  }
  await reviewRepo.deleteReview(reviewId, existing.product_id);
  return { id: reviewId };
}
