import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getConfig } from '../config/env.js';
import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { generateRandomToken, hashToken } from '../utils/crypto.js';
import { sendPasswordResetEmail, sendVerificationEmail, sendWelcomeEmail } from './emailService.js';
import * as authRepo from '../repositories/authRepository.js';
import { mergeGuestCartIntoUserCart } from '../repositories/cartRepository.js';

function issueAccessToken(user) {
  const config = getConfig();
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    },
    config.auth.accessSecret,
    { expiresIn: config.auth.accessExpiresIn },
  );
}

async function createSessionTokens(user, meta = {}, existingFamilyId = null) {
  const config = getConfig();
  const accessToken = issueAccessToken(user);
  const refreshToken = generateRandomToken(40);
  const refreshTokenHash = hashToken(refreshToken);
  const familyId = existingFamilyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + config.auth.refreshExpiresDays * 24 * 60 * 60 * 1000);

  await authRepo.createRefreshToken({
    userId: user.id,
    tokenHash: refreshTokenHash,
    familyId,
    expiresAt,
    userAgent: meta.userAgent || null,
    ipAddress: meta.ipAddress || null,
  });

  return { accessToken, refreshToken, expiresAt };
}

export async function registerUser(input, meta = {}) {
  const config = getConfig();
  const existing = await authRepo.findUserByEmail(input.email);
  if (existing) {
    throw AppError.conflict('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, config.auth.bcryptRounds);
  const verificationToken = generateRandomToken(24);
  const verificationTokenHash = hashToken(verificationToken);
  const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const user = await authRepo.createUser({
    fullName: input.fullName,
    email: input.email,
    phone: input.phone ?? null,
    passwordHash,
    verificationTokenHash,
    verificationExpiresAt,
  });

  if (meta.guestCartToken) {
    await mergeGuestCartIntoUserCart(user.id, hashToken(meta.guestCartToken));
  }

  const tokens = await createSessionTokens(user, meta);

  // Send welcome + verification emails safely without blocking registration
  await Promise.allSettled([
    sendWelcomeEmail({ to: user.email, fullName: user.fullName }),
    sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      verificationToken,
    }),
  ]);

  return {
    user,
    tokens,
    ...(config.nodeEnv === 'test' ? { verificationToken } : {}),
  };
}

export async function loginUser(input, meta = {}) {
  const config = getConfig();
  const userRow = await authRepo.findUserByLoginIdentifier(input.email);

  if (!userRow) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!userRow.is_active) {
    throw AppError.forbidden('This account has been deactivated', 'ACCOUNT_DEACTIVATED');
  }

  if (userRow.locked_until && new Date(userRow.locked_until) > new Date()) {
    throw AppError.tooManyRequests(
      'Account temporarily locked due to repeated failed login attempts. Try again later.',
      'ACCOUNT_LOCKED',
    );
  }

  const isMatch = await bcrypt.compare(input.password, userRow.password_hash);
  if (!isMatch) {
    const nextAttempts = Number(userRow.failed_login_attempts || 0) + 1;
    const shouldLock = nextAttempts >= config.auth.maxLoginAttempts;
    const lockedUntil = shouldLock
      ? new Date(Date.now() + config.auth.lockDurationMinutes * 60 * 1000)
      : null;
    await authRepo.updateLoginFailure(userRow.id, nextAttempts, lockedUntil);
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  await authRepo.recordSuccessfulLogin(userRow.id);

  if (meta.guestCartToken) {
    await mergeGuestCartIntoUserCart(userRow.id, hashToken(meta.guestCartToken));
  }

  const user = authRepo.mapUserRow(userRow);
  const tokens = await createSessionTokens(user, meta);
  return { user, tokens };
}

export async function refreshUserSession(refreshToken, meta = {}) {
  if (!refreshToken) {
    throw AppError.unauthorized('Refresh token is required', 'REFRESH_TOKEN_MISSING');
  }

  const config = getConfig();
  const tokenHash = hashToken(refreshToken);
  const record = await authRepo.findRefreshTokenByHash(tokenHash);

  if (!record) {
    throw AppError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }

  if (record.revoked_at) {
    // Reuse detected — revoke the entire token family immediately
    await authRepo.revokeRefreshTokenFamily(record.family_id);
    throw AppError.unauthorized(
      'Refresh token reuse detected. Please log in again.',
      'TOKEN_REUSE_DETECTED',
    );
  }

  if (new Date(record.expires_at) <= new Date()) {
    await authRepo.revokeRefreshTokenByHash(tokenHash);
    throw AppError.unauthorized('Refresh token has expired', 'REFRESH_TOKEN_EXPIRED');
  }

  if (!record.is_active) {
    await authRepo.revokeRefreshTokenFamily(record.family_id);
    throw AppError.forbidden('Account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  const nextRefreshToken = generateRandomToken(40);
  const nextRefreshTokenHash = hashToken(nextRefreshToken);
  const nextExpiresAt = new Date(Date.now() + config.auth.refreshExpiresDays * 24 * 60 * 60 * 1000);

  await authRepo.rotateRefreshTokenInTx({
    existingTokenId: record.id,
    userId: record.user_id,
    newTokenHash: nextRefreshTokenHash,
    familyId: record.family_id,
    expiresAt: nextExpiresAt,
    userAgent: meta.userAgent || null,
    ipAddress: meta.ipAddress || null,
  });

  const user = {
    id: record.user_id,
    email: record.email,
    role: record.role,
    fullName: record.full_name,
  };
  const accessToken = issueAccessToken(user);

  return {
    user: authRepo.mapUserRow(await authRepo.findUserById(record.user_id)),
    tokens: {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresAt: nextExpiresAt,
    },
  };
}

export async function logoutUser(refreshToken) {
  if (refreshToken) {
    await authRepo.revokeRefreshTokenByHash(hashToken(refreshToken));
  }
}

export async function getCurrentUser(userId) {
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }
  return authRepo.mapUserRow(row);
}

export async function updateCurrentUser(userId, input) {
  const updated = await authRepo.updateProfile(userId, input);
  if (!updated) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }
  return updated;
}

export async function changePassword(userId, { currentPassword, newPassword }, meta = {}) {
  const config = getConfig();
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }

  const isValid = await bcrypt.compare(currentPassword, row.password_hash);
  if (!isValid) {
    throw AppError.unauthorized('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }

  const newHash = await bcrypt.hash(newPassword, config.auth.bcryptRounds);
  await withTransaction(async (client) => {
    await authRepo.updatePasswordHash(userId, newHash, client);
    await authRepo.revokeAllUserRefreshTokens(userId, client);
  });

  const user = authRepo.mapUserRow(row);
  const tokens = await createSessionTokens(user, meta);
  return { user, tokens };
}

export async function forgotPassword(email) {
  const config = getConfig();
  const userRow = await authRepo.findUserByEmail(email);
  if (!userRow || !userRow.is_active) {
    return { sent: true };
  }

  const resetToken = generateRandomToken(24);
  const resetTokenHash = hashToken(resetToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await authRepo.setPasswordResetToken(userRow.id, resetTokenHash, expiresAt);
  await sendPasswordResetEmail({
    to: userRow.email,
    fullName: userRow.full_name,
    resetToken,
  });

  return {
    sent: true,
    ...(config.nodeEnv === 'test' ? { resetToken } : {}),
  };
}

export async function resetPassword({ token, newPassword }) {
  const config = getConfig();
  const tokenHash = hashToken(token);
  const user = await authRepo.findUserByResetTokenHash(tokenHash);

  if (
    !user ||
    !user.password_reset_expires_at ||
    new Date(user.password_reset_expires_at) <= new Date()
  ) {
    throw AppError.badRequest('Invalid or expired password reset token', 'INVALID_RESET_TOKEN');
  }

  const newHash = await bcrypt.hash(newPassword, config.auth.bcryptRounds);
  await withTransaction(async (client) => {
    await authRepo.updatePasswordHash(user.id, newHash, client);
    await authRepo.revokeAllUserRefreshTokens(user.id, client);
  });
}

export async function verifyEmail(token) {
  const user = await authRepo.verifyUserEmailByTokenHash(hashToken(token));
  if (!user) {
    throw AppError.badRequest(
      'Invalid or expired verification token',
      'INVALID_VERIFICATION_TOKEN',
    );
  }
  return user;
}

export async function resendVerification(userId) {
  const config = getConfig();
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }
  if (row.is_email_verified) {
    throw AppError.badRequest('Email is already verified', 'ALREADY_VERIFIED');
  }
  const verificationToken = generateRandomToken(24);
  await authRepo.setVerificationToken(
    row.id,
    hashToken(verificationToken),
    new Date(Date.now() + 24 * 60 * 60 * 1000),
  );
  await sendVerificationEmail({
    to: row.email,
    fullName: row.full_name,
    verificationToken,
  });
  return config.nodeEnv === 'test' ? { verificationToken } : {};
}

export async function deactivateAccount(userId, password) {
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(password, row.password_hash);
  if (!isMatch) {
    throw AppError.unauthorized('Password confirmation failed', 'INVALID_CREDENTIALS');
  }

  await authRepo.deactivateUserAccount(userId);
}
