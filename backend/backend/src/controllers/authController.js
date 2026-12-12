import { getConfig } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { generateRandomToken } from '../utils/crypto.js';
import * as authService from '../services/authService.js';

function setAuthCookies(res, { accessToken, refreshToken }) {
  const config = getConfig();
  const baseOptions = {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: '/',
  };

  res.cookie('access_token', accessToken, {
    ...baseOptions,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('refresh_token', refreshToken, {
    ...baseOptions,
    maxAge: config.auth.refreshExpiresDays * 24 * 60 * 60 * 1000,
  });

  const csrfToken = generateRandomToken(24);
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: '/',
    maxAge: config.auth.refreshExpiresDays * 24 * 60 * 60 * 1000,
  });
  return csrfToken;
}

function clearAuthCookies(res) {
  const config = getConfig();
  const options = {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: '/',
  };
  res.clearCookie('access_token', options);
  res.clearCookie('refresh_token', options);
  res.clearCookie('csrf_token', { ...options, httpOnly: false });
}

function getRequestMeta(req) {
  return {
    userAgent: req.headers['user-agent'] || null,
    ipAddress: req.ip || null,
    guestCartToken: req.headers['x-cart-token'] || req.cookies?.guest_cart_token || null,
  };
}

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.validated.body, getRequestMeta(req));
  const csrfToken = setAuthCookies(res, result.tokens);
  res.clearCookie('guest_cart_token', { path: '/', domain: getConfig().auth.cookieDomain });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      csrfToken,
      ...(result.verificationToken ? { verificationToken: result.verificationToken } : {}),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.validated.body, getRequestMeta(req));
  res.clearCookie('guest_cart_token', { path: '/', domain: getConfig().auth.cookieDomain });
  const csrfToken = setAuthCookies(res, result.tokens);

  return sendSuccess(res, {
    message: 'Logged in successfully',
    data: {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      csrfToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const tokenFromReq = req.validated?.body?.refreshToken || req.cookies?.refresh_token;
  const result = await authService.refreshUserSession(tokenFromReq, getRequestMeta(req));
  const csrfToken = setAuthCookies(res, result.tokens);

  return sendSuccess(res, {
    message: 'Session refreshed successfully',
    data: {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      csrfToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const tokenFromReq = req.body?.refreshToken || req.cookies?.refresh_token;
  await authService.logoutUser(tokenFromReq);
  clearAuthCookies(res);

  return sendSuccess(res, {
    message: 'Logged out successfully',
    data: null,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);
  return sendSuccess(res, {
    message: 'User profile retrieved successfully',
    data: user,
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateCurrentUser(req.user.id, req.validated.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: user,
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.user.id,
    req.validated.body,
    getRequestMeta(req),
  );
  const csrfToken = setAuthCookies(res, result.tokens);
  return sendSuccess(res, {
    message: 'Password changed successfully',
    data: {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      csrfToken,
    },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.validated.body.email);
  return sendSuccess(res, {
    message: 'If an account exists for that email, password reset instructions have been sent',
    data: result.resetToken ? { resetToken: result.resetToken } : null,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.validated.body);
  clearAuthCookies(res);
  return sendSuccess(res, {
    message: 'Password has been reset successfully. Please log in with your new password.',
    data: null,
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await authService.verifyEmail(req.validated.body.token);
  return sendSuccess(res, {
    message: 'Email verified successfully',
    data: user,
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const data = await authService.resendVerification(req.user.id);
  return sendSuccess(res, {
    message: 'Verification email dispatched',
    data,
  });
});

export const deactivate = asyncHandler(async (req, res) => {
  await authService.deactivateAccount(req.user.id, req.validated.body.password);
  clearAuthCookies(res);
  return sendSuccess(res, {
    message: 'Account deactivated successfully',
    data: null,
  });
});

export const getCsrfToken = asyncHandler(async (req, res) => {
  const config = getConfig();
  const csrfToken = req.cookies?.csrf_token || generateRandomToken(24);
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: '/',
  });
  return sendSuccess(res, {
    message: 'CSRF token issued',
    data: { csrfToken },
  });
});
