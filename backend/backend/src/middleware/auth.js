import jwt from 'jsonwebtoken';
import { getConfig } from '../config/env.js';
import { query } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { timingSafeEqualHex } from '../utils/crypto.js';

function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return { token, authMethod: 'bearer' };
    }
  }
  if (req.cookies?.access_token) {
    return { token: req.cookies.access_token, authMethod: 'cookie' };
  }
  return { token: null, authMethod: null };
}

async function resolveUserFromToken(token) {
  const config = getConfig();
  const payload = jwt.verify(token, config.auth.accessSecret);
  if (!payload?.sub || payload.type !== 'access') {
    throw AppError.unauthorized('Invalid access token', 'INVALID_TOKEN');
  }

  const res = await query(
    `SELECT id, full_name, email, phone, role, is_active, is_email_verified
     FROM users
     WHERE id = $1`,
    [payload.sub],
  );

  if (res.rowCount === 0) {
    throw AppError.unauthorized('Account no longer exists', 'ACCOUNT_NOT_FOUND');
  }

  const user = res.rows[0];
  if (!user.is_active) {
    throw AppError.forbidden('Account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.is_active,
    isEmailVerified: user.is_email_verified,
  };
}

export async function authenticate(req, _res, next) {
  try {
    const { token, authMethod } = extractAccessToken(req);
    if (!token) {
      throw AppError.unauthorized('Authentication required', 'AUTHENTICATION_REQUIRED');
    }

    req.user = await resolveUserFromToken(token);
    req.authMethod = authMethod;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const { token, authMethod } = extractAccessToken(req);
    if (!token) {
      if (req.cookies?.refresh_token && /\/(cart|checkout|payments)$/.test(req.baseUrl))
        return next(AppError.unauthorized('Session expired', 'SESSION_EXPIRED'));
      return next();
    }
    req.user = await resolveUserFromToken(token);
    req.authMethod = authMethod;
    return next();
  } catch (err) {
    if (/\/(cart|checkout|payments)$/.test(req.baseUrl)) {
      return next(
        err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError'
          ? AppError.unauthorized('Session expired', 'SESSION_EXPIRED')
          : err,
      );
    }
    return next();
  }
}

export function authorize(...allowedRoles) {
  return function rbacMiddleware(req, _res, next) {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required', 'AUTHENTICATION_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          'Insufficient permissions for this operation',
          'INSUFFICIENT_PERMISSIONS',
        ),
      );
    }
    return next();
  };
}

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireCsrfForCookies(req, _res, next) {
  const config = getConfig();
  if (!config.auth.csrfEnabled) {
    return next();
  }

  if (!UNSAFE_METHODS.has(req.method)) {
    return next();
  }

  // Only enforce CSRF when request relies on cookies rather than explicit Bearer auth
  if (req.authMethod === 'bearer' || req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  // Public webhooks use cryptographic provider signatures instead of cookies
  if (req.originalUrl.includes('/payments/webhook')) {
    return next();
  }

  // Credentialed entry endpoints should not fail due to stale cookies from an older session
  const csrfExemptAuthPaths = [
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/auth/forgot-password',
    '/api/v1/auth/reset-password',
    '/api/v1/auth/verify-email',
  ];
  if (csrfExemptAuthPaths.some((p) => req.originalUrl.startsWith(p))) {
    return next();
  }

  const hasAuthCookies = Boolean(req.cookies?.access_token || req.cookies?.refresh_token);
  if (!hasAuthCookies) {
    return next();
  }

  const cookieToken = req.cookies?.csrf_token;
  const headerToken = req.headers['x-csrf-token'];

  if (
    !cookieToken ||
    typeof headerToken !== 'string' ||
    !timingSafeEqualHex(cookieToken, headerToken)
  ) {
    return next(AppError.forbidden('Invalid or missing CSRF token', 'CSRF_TOKEN_INVALID'));
  }

  return next();
}
