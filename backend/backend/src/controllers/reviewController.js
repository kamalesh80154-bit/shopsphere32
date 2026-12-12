import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPagination, sendSuccess } from "../utils/apiResponse.js";
import * as reviewService from "../services/reviewService.js";

export const listProductReviews = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await reviewService.listReviewsForProduct(req.validated.params.idOrSlug, q);
  return sendSuccess(res, {
    message: "Product reviews retrieved successfully",
    data: {
      summary: result.summary,
      items: result.items,
    },
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.addReview(
    req.validated.params.id,
    req.user,
    req.validated.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: "Review added successfully",
    data: review,
  });
});

export const updateReview = asyncHandler(async (req, res) => {
  const review = await reviewService.editReview(
    req.validated.params.reviewId,
    req.user,
    req.validated.body
  );
  return sendSuccess(res, {
    message: "Review updated successfully",
    data: review,
  });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const result = await reviewService.removeReview(req.validated.params.reviewId, req.user);
  return sendSuccess(res, {
    message: "Review deleted successfully",
    data: result,
  });
});
