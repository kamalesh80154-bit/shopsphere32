import { AppError } from "../utils/AppError.js";

export function validate(schemas) {
  return function validationMiddleware(req, _res, next) {
    req.validated = req.validated || {};
    const issues = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        issues.push(
          ...result.error.issues.map((i) => ({
            location: "params",
            path: i.path.join("."),
            message: i.message,
          }))
        );
      } else {
        req.validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        issues.push(
          ...result.error.issues.map((i) => ({
            location: "query",
            path: i.path.join("."),
            message: i.message,
          }))
        );
      } else {
        req.validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        issues.push(
          ...result.error.issues.map((i) => ({
            location: "body",
            path: i.path.join("."),
            message: i.message,
          }))
        );
      } else {
        req.validated.body = result.data;
        req.body = result.data;
      }
    }

    if (issues.length > 0) {
      return next(AppError.unprocessable("Request validation failed", "VALIDATION_ERROR", issues));
    }

    return next();
  };
}
