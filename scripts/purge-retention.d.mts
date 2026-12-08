import type { PoolClient } from "pg";

export interface RetentionConfig {
  passwordResetRetentionDays: number;
  searchHistoryRetentionDays: number;
  dataExportRetentionDays: number;
  messageRetentionMonths: number;
  auditLogRetentionMonths: number;
}

export interface RetentionSummary {
  expiredAuthSessions: number;
  expiredAuthVerifications: number;
  stalePasswordResetTokens: number;
  staleSearchHistory: number;
  expiredDataExports: number;
  expiredMessageContent: number;
  expiredAuditLogs: number;
}

export function resolveRetentionConfig(
  env?: NodeJS.ProcessEnv
): RetentionConfig;

export function runRetentionPurge(
  client: PoolClient,
  config?: RetentionConfig
): Promise<RetentionSummary>;
