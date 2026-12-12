import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPagination, sendSuccess } from '../utils/apiResponse.js';
import { validateUploadedImageBuffer } from '../middleware/upload.js';
import * as productService from '../services/productService.js';

function reqMeta(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.headers['user-agent'] || null,
    requestId: req.id || null,
  };
}

export const listProducts = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const result = await productService.listProducts(q, req.user?.role || null);
  return sendSuccess(res, {
    message: 'Products retrieved successfully',
    data: result.items,
    pagination: buildPagination(q.page, q.limit, result.total),
  });
});

export const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 8;
  const result = await productService.getFeaturedProducts(limit);
  return sendSuccess(res, {
    message: 'Featured products retrieved successfully',
    data: result.items,
    pagination: buildPagination(1, Math.min(20, limit), result.total),
  });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await productService.getProductByIdOrSlug(
    req.validated.params.idOrSlug,
    req.user?.role || null,
  );
  return sendSuccess(res, {
    message: 'Product retrieved successfully',
    data: product,
  });
});

export const getRelatedProducts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 4;
  const items = await productService.getRelatedProducts(req.validated.params.idOrSlug, limit);
  return sendSuccess(res, {
    message: 'Related products retrieved successfully',
    data: items,
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.validated.body, req.user, reqMeta(req));
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully',
    data: product,
  });
});

export const replaceProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message: 'Product replaced successfully',
    data: product,
  });
});

export const patchProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message: 'Product updated successfully',
    data: product,
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const archive = req.query.archive === 'true';
  const result = await productService.removeProduct(
    req.validated.params.id,
    { archive },
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message:
      result.action === 'archived' ? 'Product archived safely' : 'Product deleted successfully',
    data: result,
  });
});

export const uploadProductImage = asyncHandler(async (req, res) => {
  let fileInfo = null;
  if (req.file) {
    const validatedFile = validateUploadedImageBuffer(req.file);
    fileInfo = {
      buffer: req.file.buffer,
      mimeType: validatedFile.mimeType,
      extension: validatedFile.extension,
    };
  }
  const saved = await productService.addProductImage(
    req.validated.params.id,
    { fileInfo, body: req.validated.body },
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product image added successfully',
    data: { ...saved, storageProvider: saved.storage_provider },
  });
});

export const deleteProductImage = asyncHandler(async (req, res) => {
  const result = await productService.removeProductImage(
    req.validated.params.id,
    req.validated.params.imageId,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message: 'Product image deleted successfully',
    data: result,
  });
});

export const createVariant = asyncHandler(async (req, res) => {
  const variant = await productService.createVariant(
    req.validated.params.id,
    req.validated.body,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product variant created successfully',
    data: variant,
  });
});

export const patchVariant = asyncHandler(async (req, res) => {
  const variant = await productService.updateVariant(
    req.validated.params.id,
    req.validated.params.variantId,
    req.validated.body,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message: 'Product variant updated successfully',
    data: variant,
  });
});

export const deleteVariant = asyncHandler(async (req, res) => {
  const result = await productService.removeVariant(
    req.validated.params.id,
    req.validated.params.variantId,
    req.user,
    reqMeta(req),
  );
  return sendSuccess(res, {
    message: `Product variant ${result.action} successfully`,
    data: result.variant,
  });
});
