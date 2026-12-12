import rateLimit from "express-rate-limit";
import { getConfig } from "../config/env.js";

function buildRateLimitResponse(message, code) {
  return {
    success: false,
    message,
    code,
  };
}

export function createApiRateLimiter() {
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
  return rateLimit({
    windowMs,
    limit: () => {
      const config = getConfig();
      return config.isTest ? 5000 : config.rateLimit.max;
    },
    standardHeaders: true,
    legacyHeaders: false,
    message: buildRateLimitResponse(
      "Too many requests from this IP, please try again later",
      "RATE_LIMIT_EXCEEDED"
    ),
  });
}

export function createAuthRateLimiter() {
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
  return rateLimit({
    windowMs,
    limit: () => {
      const config = getConfig();
      return config.isTest ? 1000 : config.rateLimit.authMax;
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    message: buildRateLimitResponse(
      "Too many authentication attempts, please try again later",
      "AUTH_RATE_LIMIT_EXCEEDED"
    ),
  });
}
