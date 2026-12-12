import { query, withTransaction } from "../config/database.js";

const PUBLIC_USER_COLS = `
  id, full_name, email, phone, role, is_active, is_email_verified,
  notification_preferences, last_login_at, created_at, updated_at
`;

export function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.is_active,
    isEmailVerified: row.is_email_verified,
    notificationPreferences: row.notification_preferences,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findUserByEmail(email) {
  const res = await query(
    `SELECT ${PUBLIC_USER_COLS}, password_hash, failed_login_attempts, locked_until, deactivated_at
     FROM users
     WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return res.rows[0] || null;
}

export async function findUserByLoginIdentifier(identifier) {
  const res = await query(
    `SELECT ${PUBLIC_USER_COLS}, password_hash, failed_login_attempts, locked_until, deactivated_at
     FROM users
     WHERE LOWER(email) = LOWER($1)
        OR (LOWER(full_name) = LOWER($1) AND role IN ('admin', 'staff'))
     ORDER BY (LOWER(email) = LOWER($1)) DESC
     LIMIT 1`,
    [identifier]
  );
  return res.rows[0] || null;
}

export async function findUserById(id) {
  const res = await query(
    `SELECT ${PUBLIC_USER_COLS}, password_hash, failed_login_attempts, locked_until, deactivated_at
     FROM users
     WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export async function createUser({
  fullName,
  email,
  phone = null,
  passwordHash,
  verificationTokenHash,
  verificationExpiresAt,
}) {
  const res = await query(
    `INSERT INTO users
      (full_name, email, phone, password_hash, role, email_verification_token_hash, email_verification_expires_at)
     VALUES ($1, $2, $3, $4, 'customer', $5, $6)
     RETURNING ${PUBLIC_USER_COLS}`,
    [fullName, email, phone, passwordHash, verificationTokenHash, verificationExpiresAt]
  );
  return mapUserRow(res.rows[0]);
}

export async function updateLoginFailure(userId, attempts, lockedUntil) {
  await query(
    `UPDATE users
     SET failed_login_attempts = $2, locked_until = $3
     WHERE id = $1`,
    [userId, attempts, lockedUntil]
  );
}

export async function recordSuccessfulLogin(userId) {
  await query(
    `UPDATE users
     SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
     WHERE id = $1`,
    [userId]
  );
}

export async function createRefreshToken(
  { userId, tokenHash, familyId, expiresAt, userAgent = null, ipAddress = null },
  dbClient = null
) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, family_id, expires_at, created_at`,
    [userId, tokenHash, familyId, expiresAt, userAgent, ipAddress]
  );
  return res.rows[0];
}

export async function findRefreshTokenByHash(tokenHash, dbClient = null) {
  const executor = dbClient || { query };
  const res = await executor.query(
    `SELECT rt.*, u.is_active, u.role, u.email, u.full_name
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

export async function revokeRefreshTokenByHash(tokenHash) {
  await query(
    `UPDATE refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE token_hash = $1`,
    [tokenHash]
  );
}

export async function revokeRefreshTokenFamily(familyId, dbClient = null) {
  const executor = dbClient || { query };
  await executor.query(
    `UPDATE refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE family_id = $1`,
    [familyId]
  );
}

export async function revokeAllUserRefreshTokens(userId, dbClient = null) {
  const executor = dbClient || { query };
  await executor.query(
    `UPDATE refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

export async function rotateRefreshTokenInTx({
  existingTokenId,
  userId,
  newTokenHash,
  familyId,
  expiresAt,
  userAgent,
  ipAddress,
}) {
  return withTransaction(async (client) => {
    const newRow = await createRefreshToken(
      { userId, tokenHash: newTokenHash, familyId, expiresAt, userAgent, ipAddress },
      client
    );
    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW(), replaced_by_token_id = $2
       WHERE id = $1`,
      [existingTokenId, newRow.id]
    );
    return newRow;
  });
}

export async function updateProfile(userId, { fullName, phone }) {
  const fields = [];
  const params = [userId];
  let idx = 2;

  if (fullName !== undefined) {
    fields.push(`full_name = $${idx++}`);
    params.push(fullName);
  }
  if (phone !== undefined) {
    fields.push(`phone = $${idx++}`);
    params.push(phone);
  }

  const res = await query(
    `UPDATE users SET ${fields.join(", ")} WHERE id = $1 RETURNING ${PUBLIC_USER_COLS}`,
    params
  );
  return mapUserRow(res.rows[0]);
}

export async function updatePasswordHash(userId, passwordHash, dbClient = null) {
  const executor = dbClient || { query };
  await executor.query(
    `UPDATE users
     SET password_hash = $2, password_reset_token_hash = NULL, password_reset_expires_at = NULL
     WHERE id = $1`,
    [userId, passwordHash]
  );
}

export async function setPasswordResetToken(userId, tokenHash, expiresAt) {
  await query(
    `UPDATE users
     SET password_reset_token_hash = $2, password_reset_expires_at = $3
     WHERE id = $1`,
    [userId, tokenHash, expiresAt]
  );
}

export async function findUserByResetTokenHash(tokenHash) {
  const res = await query(
    `SELECT id, full_name, email, is_active, password_reset_expires_at
     FROM users
     WHERE password_reset_token_hash = $1`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

export async function setVerificationToken(userId, tokenHash, expiresAt) {
  await query(
    `UPDATE users
     SET email_verification_token_hash = $2, email_verification_expires_at = $3
     WHERE id = $1`,
    [userId, tokenHash, expiresAt]
  );
}

export async function verifyUserEmailByTokenHash(tokenHash) {
  const res = await query(
    `UPDATE users
     SET is_email_verified = TRUE,
         email_verification_token_hash = NULL,
         email_verification_expires_at = NULL
     WHERE email_verification_token_hash = $1
       AND email_verification_expires_at > NOW()
     RETURNING ${PUBLIC_USER_COLS}`,
    [tokenHash]
  );
  return mapUserRow(res.rows[0]);
}

export async function deactivateUserAccount(userId) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE users
       SET is_active = FALSE, deactivated_at = NOW()
       WHERE id = $1`,
      [userId]
    );
    await revokeAllUserRefreshTokens(userId, client);
  });
}
