#!/usr/bin/env node
/**
 * Data-retention maintenance pass.
 *
 * Purges expired Better Auth sessions/verifications and the application tables
 * governed by the retention windows. Runs inside a single transaction so a
 * failure never leaves a half-purged database.
 *
 * Usage: node scripts/purge-retention.mjs
 */
import { pathToFileURL } from "node:url";
import { Pool } from "pg";

function days(raw, fallback) {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function resolveRetentionConfig(env = process.env) {
  return {
    passwordResetRetentionDays: days(env.PASSWORD_RESET_RETENTION_DAYS, 7),
    searchHistoryRetentionDays: days(env.SEARCH_HISTORY_RETENTION_DAYS, 365),
    dataExportRetentionDays: days(env.DATA_EXPORT_RETENTION_DAYS, 7),
    messageRetentionMonths: days(env.MESSAGE_RETENTION_MONTHS, 18),
    auditLogRetentionMonths: days(env.AUDIT_LOG_RETENTION_MONTHS, 24),
  };
}

async function deleteCount(client, query, params = []) {
  const result = await client.query(query, params);
  return result.rowCount ?? 0;
}

/**
 * Runs every retention delete on the given client inside one transaction.
 * Exported so the integration suite can exercise the real SQL against a
 * migrated database instead of a copy of the queries.
 */
export async function runRetentionPurge(client, config = resolveRetentionConfig()) {
  const summary = {
    expiredAuthSessions: 0,
    expiredAuthVerifications: 0,
    stalePasswordResetTokens: 0,
    staleSearchHistory: 0,
    expiredDataExports: 0,
    expiredMessageContent: 0,
    expiredAuditLogs: 0,
  };

  await client.query("BEGIN");
  try {
    summary.expiredAuthSessions = await deleteCount(
      client,
      `DELETE FROM auth_sessions
       WHERE expires_at < NOW()`
    );

    summary.expiredAuthVerifications = await deleteCount(
      client,
      `DELETE FROM auth_verifications
       WHERE expires_at < NOW()`
    );

    summary.stalePasswordResetTokens = await deleteCount(
      client,
      `DELETE FROM password_reset_tokens
       WHERE expires_at < NOW() - ($1::text || ' days')::interval
          OR (used_at IS NOT NULL AND used_at < NOW() - ($1::text || ' days')::interval)`,
      [String(config.passwordResetRetentionDays)]
    );

    summary.staleSearchHistory = await deleteCount(
      client,
      `DELETE FROM user_search_history
       WHERE created_at < NOW() - ($1::text || ' days')::interval`,
      [String(config.searchHistoryRetentionDays)]
    );

    summary.expiredDataExports = await deleteCount(
      client,
      `DELETE FROM data_export_requests
       WHERE COALESCE(expires_at, created_at + ($1::text || ' days')::interval)
             < NOW()`,
      [String(config.dataExportRetentionDays)]
    );

    summary.expiredMessageContent = await deleteCount(
      client,
      `UPDATE conversation_messages
       SET content = NULL,
           metadata = '{}'::jsonb,
           deleted_at = NOW()
       WHERE conversation_id IN (
         SELECT id FROM conversations
         WHERE last_message_at < NOW() - ($1::text || ' months')::interval
       )
       AND deleted_at IS NULL
       AND content IS NOT NULL`,
      [String(config.messageRetentionMonths)]
    );

    summary.expiredAuditLogs = await deleteCount(
      client,
      `DELETE FROM audit_logs
        WHERE created_at < NOW() - ($1::text || ' months')::interval
          AND actor_user_id NOT IN (
            SELECT target_id FROM legal_holds
            WHERE target_type = 'user' AND released_at IS NULL
          )
          AND target_user_id NOT IN (
            SELECT target_id FROM legal_holds
            WHERE target_type = 'user' AND released_at IS NULL
          )`,
      [String(config.auditLogRetentionMonths)]
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }

  return summary;
}

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim() || "";

  if (!connectionString) {
    console.error("DATABASE_URL is not configured.");
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString });
  try {
    const client = await pool.connect();
    try {
      const summary = await runRetentionPurge(client, resolveRetentionConfig());
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          category: "maintenance",
          action: "purge_retention",
          summary,
        })
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

const directEntry = process.argv[1];
const isDirectRun =
  Boolean(directEntry) && import.meta.url === pathToFileURL(directEntry).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
