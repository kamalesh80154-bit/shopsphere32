import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPagination, sendSuccess } from "../utils/apiResponse.js";
import * as categoryService from "../services/categoryService.js";

function reqMeta(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.headers["user-agent"] || null,
    requestId: req.id || null,
  };
}

export const listCategories = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await categoryService.listCategories(q, req.user?.role || null);
  return sendSuccess(res, {
    message: "Categories retrieved successfully",
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const getCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategory(
    req.validated.params.idOrSlug,
    req.user?.role || null
  );
  return sendSuccess(res, {
    message: "Category retrieved successfully",
    data: category,
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const created = await categoryService.createCategory(req.validated.body, req.user, reqMeta(req));
  return sendSuccess(res, {
    statusCode: 201,
    message: "Category created successfully",
    data: created,
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const updated = await categoryService.updateCategory(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message: "Category updated successfully",
    data: updated,
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const result = await categoryService.removeCategory(
    req.validated.params.id,
    req.validated.query || {},
    req.user,
    reqMeta(req)
  );
  return sendSuccess(res, {
    message:
      result.action === "archived"
        ? "Category archived successfully"
        : "Category deleted successfully",
    data: result.category,
  });
});
