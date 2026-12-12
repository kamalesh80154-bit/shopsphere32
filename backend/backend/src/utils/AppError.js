export class AppError extends Error {
  constructor(message, { statusCode = 500, code = "INTERNAL_ERROR", details = undefined } = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message, code = "BAD_REQUEST", details) {
    return new AppError(message, { statusCode: 400, code, details });
  }

  static unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
    return new AppError(message, { statusCode: 401, code });
  }

  static forbidden(message = "You do not have permission to perform this action", code = "FORBIDDEN") {
    return new AppError(message, { statusCode: 403, code });
  }

  static notFound(message = "Resource not found", code = "NOT_FOUND") {
    return new AppError(message, { statusCode: 404, code });
  }

  static conflict(message = "Resource conflict", code = "CONFLICT", details) {
    return new AppError(message, { statusCode: 409, code, details });
  }

  static unprocessable(message = "Validation failed", code = "VALIDATION_ERROR", details) {
    return new AppError(message, { statusCode: 422, code, details });
  }

  static tooManyRequests(message = "Too many requests, please try again later", code = "RATE_LIMITED") {
    return new AppError(message, { statusCode: 429, code });
  }

  static serviceUnavailable(message = "Service temporarily unavailable", code = "SERVICE_UNAVAILABLE") {
    return new AppError(message, { statusCode: 503, code });
  }
}
