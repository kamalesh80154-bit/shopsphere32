import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";
import { getConfig } from "../config/env.js";

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: "ROUTE_NOT_FOUND",
  });
}

function mapKnownError(err) {
  if (err instanceof AppError) {
    return err;
  }

  if (err?.name === "ZodError" || Array.isArray(err?.issues)) {
    const details = (err.issues || []).map((issue) => ({
      path: issue.path?.join(".") || "request",
      message: issue.message,
    }));
    return new AppError("Request validation failed", {
      statusCode: 422,
      code: "VALIDATION_ERROR",
      details,
    });
  }

  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return AppError.badRequest("Malformed JSON request payload", "INVALID_JSON");
  }

  if (err?.type === "entity.too.large") {
    return new AppError("Request payload exceeds allowed size limit", {
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  if (err?.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return new AppError("Uploaded file exceeds maximum allowed size", {
        statusCode: 413,
        code: "FILE_TOO_LARGE",
      });
    }
    return AppError.badRequest(err.message || "Invalid file upload", "UPLOAD_ERROR");
  }

  if (err?.name === "TokenExpiredError") {
    return AppError.unauthorized("Authentication token has expired", "TOKEN_EXPIRED");
  }
  if (err?.name === "JsonWebTokenError") {
    return AppError.unauthorized("Invalid authentication token", "INVALID_TOKEN");
  }

  // PostgreSQL error codes
  if (err?.code === "23505") {
    return AppError.conflict("A record with this unique value already exists", "DUPLICATE_RESOURCE", {
      constraint: err.constraint,
    });
  }
  if (err?.code === "23503") {
    return AppError.conflict("Referenced record does not exist or is still in use", "FOREIGN_KEY_VIOLATION", {
      constraint: err.constraint,
    });
  }
  if (err?.code === "23514") {
    return AppError.badRequest("Database constraint check failed", "CHECK_CONSTRAINT_VIOLATION", {
      constraint: err.constraint,
    });
  }
  if (err?.code === "22P02") {
    return AppError.badRequest("Invalid identifier or parameter format", "INVALID_INPUT_SYNTAX");
  }

  return null;
}

export function errorHandler(err, req, res, _next) {
  const mapped = mapKnownError(err);
  let isProduction = false;
  try {
    isProduction = getConfig().isProduction;
  } catch {
    isProduction = process.env.NODE_ENV === "production";
  }

  if (mapped) {
    if (mapped.statusCode >= 500) {
      logger.error(mapped.message, {
        requestId: req.id,
        path: req.originalUrl,
        method: req.method,
        code: mapped.code,
        stack: isProduction ? undefined : err.stack,
      });
    }
    return res.status(mapped.statusCode).json({
      success: false,
      message: mapped.message,
      code: mapped.code,
      ...(mapped.details !== undefined ? { details: mapped.details } : {}),
    });
  }

  logger.error("Unhandled server error", {
    requestId: req.id,
    path: req.originalUrl,
    method: req.method,
    error: err?.message,
    stack: isProduction ? undefined : err?.stack,
  });

  return res.status(500).json({
    success: false,
    message: isProduction ? "An unexpected internal error occurred" : err?.message || "Internal server error",
    code: "INTERNAL_SERVER_ERROR",
  });
}
