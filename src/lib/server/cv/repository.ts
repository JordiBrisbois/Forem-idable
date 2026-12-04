import "server-only";
import { createHash } from "node:crypto";
import { db, ensureDatabase } from "@/lib/server/db";
import { cvAiConfig } from "./config";
import type { CvAdviceResult } from "@/lib/server/schema/cv";

export interface CvProfileRecord {
  id: number;
  fileName: string;
  contentHash: string;
  cvText: string;
  pages: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CvProfileMeta {
  fileName: string;
  contentHash: string;
  pages: number;
  updatedAt: string;
}

export interface CvQuota {
  daily: { used: number; limit: number; remaining: number };
  monthly: { used: number; limit: number; remaining: number };
}

export interface CvStatus {
  configured: boolean;
  model: string;
  profile: CvProfileMeta | null;
  quota: CvQuota;
}

function hashCv(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function toProfile(row: Record<string, unknown>): CvProfileRecord {
  return {
    id: Number(row.id),
    fileName: String(row.file_name),
    contentHash: String(row.content_hash),
    cvText: String(row.cv_text),
    pages: Number(row.page_count ?? 0),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

export async function getCvProfile(userId: number): Promise<CvProfileRecord | null> {
  await ensureDatabase();
  const result = await db.query<Record<string, unknown>>(
    `SELECT id, file_name, content_hash, cv_text, page_count, created_at, updated_at
     FROM cv_profiles WHERE user_id = $1`,
    [userId]
  );
  return result.rows[0] ? toProfile(result.rows[0]) : null;
}

export async function saveCvProfile(input: {
  userId: number;
  fileName: string;
  cvText: string;
  pages: number;
}): Promise<CvProfileRecord> {
  await ensureDatabase();
  const contentHash = hashCv(input.cvText);
  const result = await db.query<Record<string, unknown>>(
    `INSERT INTO cv_profiles (user_id, file_name, content_hash, cv_text, page_count, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       file_name = EXCLUDED.file_name,
       content_hash = EXCLUDED.content_hash,
       cv_text = EXCLUDED.cv_text,
       page_count = EXCLUDED.page_count,
       updated_at = NOW()
     RETURNING id, file_name, content_hash, cv_text, page_count, created_at, updated_at`,
    [input.userId, input.fileName.slice(0, 180), contentHash, input.cvText, input.pages]
  );
  return toProfile(result.rows[0]);
}

/** Deletes both the CV and its cached advice (GDPR deletion). */
export async function deleteCvProfile(userId: number): Promise<void> {
  await ensureDatabase();
  await db.query(`DELETE FROM cv_profiles WHERE user_id = $1`, [userId]);
  await db.query(`DELETE FROM cv_advices WHERE user_id = $1`, [userId]);
}

export async function getCachedCvAdvice(input: {
  userId: number;
  offerId: string;
  profileHash: string;
  includeLetter: boolean;
}): Promise<CvAdviceResult | null> {
  await ensureDatabase();
  const result = await db.query<{ result: CvAdviceResult }>(
    `SELECT result FROM cv_advices
     WHERE user_id = $1 AND offer_id = $2 AND profile_hash = $3 AND include_letter = $4
     ORDER BY created_at DESC LIMIT 1`,
    [input.userId, input.offerId, input.profileHash, input.includeLetter]
  );
  return result.rows[0]?.result ?? null;
}

export async function saveCvAdvice(input: {
  userId: number;
  offerId: string;
  profileHash: string;
  includeLetter: boolean;
  result: CvAdviceResult;
}): Promise<void> {
  await ensureDatabase();
  await db.query(
    `INSERT INTO cv_advices (user_id, offer_id, profile_hash, result, model, include_letter)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6)
     ON CONFLICT (user_id, offer_id, profile_hash, include_letter) DO UPDATE SET
       result = EXCLUDED.result,
       model = EXCLUDED.model,
       created_at = NOW()`,
    [
      input.userId,
      input.offerId,
      input.profileHash,
      JSON.stringify(input.result),
      cvAiConfig.model,
      input.includeLetter,
    ]
  );
}

export async function getCvQuota(userId: number): Promise<CvQuota> {
  await ensureDatabase();
  const result = await db.query<{ daily: string; monthly: string }>(
    `SELECT
       COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS daily,
       COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()))::text AS monthly
     FROM cv_usage WHERE user_id = $1`,
    [userId]
  );

  const dailyUsed = Number(result.rows[0]?.daily ?? 0);
  const monthlyUsed = Number(result.rows[0]?.monthly ?? 0);

  return {
    daily: {
      used: dailyUsed,
      limit: cvAiConfig.dailyLimit,
      remaining: Math.max(0, cvAiConfig.dailyLimit - dailyUsed),
    },
    monthly: {
      used: monthlyUsed,
      limit: cvAiConfig.monthlyLimit,
      remaining: Math.max(0, cvAiConfig.monthlyLimit - monthlyUsed),
    },
  };
}

export async function recordCvUsage(userId: number, offerId: string): Promise<void> {
  await ensureDatabase();
  await db.query(`INSERT INTO cv_usage (user_id, offer_id) VALUES ($1, $2)`, [userId, offerId]);
}

export async function getCvStatus(userId: number): Promise<CvStatus> {
  const [profile, quota] = await Promise.all([getCvProfile(userId), getCvQuota(userId)]);

  return {
    configured: cvAiConfig.enabled && cvAiConfig.apiKey.length > 0,
    model: cvAiConfig.model,
    profile: profile
      ? {
          fileName: profile.fileName,
          contentHash: profile.contentHash,
          pages: profile.pages,
          updatedAt: profile.updatedAt.toISOString(),
        }
      : null,
    quota,
  };
}
