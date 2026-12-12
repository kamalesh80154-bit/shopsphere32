import { query } from "../config/database.js";

export async function recordAuditLog(
  {
    actorUserId = null,
    actorRole = null,
    action,
    entityType,
    entityId = null,
    beforeState = null,
    afterState = null,
    ipAddress = null,
    userAgent = null,
    requestId = null,
  },
  dbClient = null
) {
  const executor = dbClient || { query };
  await executor.query(
    `INSERT INTO audit_logs
      (actor_user_id, actor_role, action, entity_type, entity_id, before_state, after_state, ip_address, user_agent, request_id)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10)`,
    [
      actorUserId,
      actorRole,
      action,
      entityType,
      entityId ? String(entityId) : null,
      beforeState ? JSON.stringify(beforeState) : null,
      afterState ? JSON.stringify(afterState) : null,
      ipAddress,
      userAgent,
      requestId,
    ]
  );
}
