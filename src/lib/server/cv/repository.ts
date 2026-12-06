import "server-only";
import { createHash } from "node:crypto";
import { db, ensureDatabase } from "@/lib/server/db";
import { cvAiConfig } from "./config";
import type { CvAdviceResult } from "@/lib/server/schema/cv";

export const MAX_CV_PROFILES = 5;

export class CvProfileLimitError extends Error {
  constructor() {
    super("Vous pouvez conserver au maximum 5 CV.");
    this.name = "CvProfileLimitError";
  }
}

export class CvProfileNotFoundError extends Error {
  constructor() {
    super("CV introuvable.");
    this.name = "CvProfileNotFoundError";
  }
}

export interface CvProfileRecord {
  id: number;
  label: string;
  fileName: string;
  contentHash: string;
  cvText: string;
  pages: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CvProfileMeta {
  id: number;
  label: string;
  fileName: string;
  contentHash: string;
  pages: number;
  isDefault: boolean;
  updatedAt: string;
}

export interface CvQuota {
  daily: { used: number; limit: number; remaining: number };
  monthly: { used: number; limit: number; remaining: number };
}

export interface CvStatus {
  configured: boolean;
  model: string;
  profiles: CvProfileMeta[];
  defaultProfileId: number | null;
  quota: CvQuota;
}

function hashCv(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function toProfile(row: Record<string, unknown>): CvProfileRecord {
  return {
    id: Number(row.id),
    label: String(row.label ?? "Mon CV"),
    fileName: String(row.file_name),
    contentHash: String(row.content_hash),
    cvText: String(row.cv_text),
    pages: Number(row.page_count ?? 0),
    isDefault: Boolean(row.is_default),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function toMeta(profile: CvProfileRecord): CvProfileMeta {
  return {
    id: profile.id,
    label: profile.label,
    fileName: profile.fileName,
    contentHash: profile.contentHash,
    pages: profile.pages,
    isDefault: profile.isDefault,
    updatedAt: profile.updatedAt.toISOString(),
  };
}

const PROFILE_COLUMNS =
  "id, label, file_name, content_hash, cv_text, page_count, is_default, created_at, updated_at";

export async function listCvProfiles(userId: number): Promise<CvProfileRecord[]> {
  await ensureDatabase();
  const result = await db.query<Record<string, unknown>>(
    `SELECT ${PROFILE_COLUMNS} FROM cv_profiles
     WHERE user_id = $1
     ORDER BY is_default DESC, updated_at DESC`,
    [userId]
  );
  return result.rows.map(toProfile);
}

export async function getCvProfileById(
  userId: number,
  profileId: number
): Promise<CvProfileRecord | null> {
  await ensureDatabase();
  const result = await db.query<Record<string, unknown>>(
    `SELECT ${PROFILE_COLUMNS} FROM cv_profiles WHERE user_id = $1 AND id = $2`,
    [userId, profileId]
  );
  return result.rows[0] ? toProfile(result.rows[0]) : null;
}

export async function getDefaultCvProfile(userId: number): Promise<CvProfileRecord | null> {
  await ensureDatabase();
  const result = await db.query<Record<string, unknown>>(
    `SELECT ${PROFILE_COLUMNS} FROM cv_profiles
     WHERE user_id = $1
     ORDER BY is_default DESC, updated_at DESC
     LIMIT 1`,
    [userId]
  );
  return result.rows[0] ? toProfile(result.rows[0]) : null;
}

/**
 * Creates a CV under a per-user lock.
 *
 * The lock makes the 5-CV limit and the single-default invariant safe under
 * concurrent uploads; a duplicate hash returns the existing profile instead of
 * consuming a slot.
 */
export async function createCvProfile(input: {
  userId: number;
  label: string;
  fileName: string;
  cvText: string;
  pages: number;
}): Promise<{ profile: CvProfileRecord; duplicate: boolean }> {
  await ensureDatabase();
  const contentHash = hashCv(input.cvText);
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    await client.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [input.userId]);

    const countResult = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM cv_profiles WHERE user_id = $1`,
      [input.userId]
    );
    const count = Number(countResult.rows[0].count);
    if (count >= MAX_CV_PROFILES) throw new CvProfileLimitError();

    const inserted = await client.query<Record<string, unknown>>(
      `INSERT INTO cv_profiles
         (user_id, label, file_name, content_hash, cv_text, page_count, is_default, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       ON CONFLICT (user_id, content_hash) DO NOTHING
       RETURNING ${PROFILE_COLUMNS}`,
      [
        input.userId,
        input.label.slice(0, 60),
        input.fileName.slice(0, 180),
        contentHash,
        input.cvText,
        input.pages,
        count === 0,
      ]
    );

    if (inserted.rows[0]) {
      await client.query("COMMIT");
      return { profile: toProfile(inserted.rows[0]), duplicate: false };
    }

    const existing = await client.query<Record<string, unknown>>(
      `SELECT ${PROFILE_COLUMNS} FROM cv_profiles WHERE user_id = $1 AND content_hash = $2`,
      [input.userId, contentHash]
    );
    await client.query("COMMIT");
    if (!existing.rows[0]) throw new CvProfileNotFoundError();
    return { profile: toProfile(existing.rows[0]), duplicate: true };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function renameCvProfile(
  userId: number,
  profileId: number,
  label: string
): Promise<CvProfileRecord> {
  await ensureDatabase();
  const result = await db.query<Record<string, unknown>>(
    `UPDATE cv_profiles SET label = $3, updated_at = NOW()
     WHERE user_id = $1 AND id = $2
     RETURNING ${PROFILE_COLUMNS}`,
    [userId, profileId, label.slice(0, 60)]
  );
  if (!result.rows[0]) throw new CvProfileNotFoundError();
  return toProfile(result.rows[0]);
}

export async function setDefaultCvProfile(
  userId: number,
  profileId: number
): Promise<void> {
  await ensureDatabase();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const exists = await client.query(
      `SELECT id FROM cv_profiles WHERE user_id = $1 AND id = $2 FOR UPDATE`,
      [userId, profileId]
    );
    if (!exists.rows[0]) throw new CvProfileNotFoundError();
    await client.query(`UPDATE cv_profiles SET is_default = false WHERE user_id = $1`, [userId]);
    await client.query(
      `UPDATE cv_profiles SET is_default = true, updated_at = NOW()
       WHERE user_id = $1 AND id = $2`,
      [userId, profileId]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteCvProfile(userId: number, profileId: number): Promise<void> {
  await ensureDatabase();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const profile = await client.query<{ content_hash: string; is_default: boolean }>(
      `SELECT content_hash, is_default FROM cv_profiles
       WHERE user_id = $1 AND id = $2 FOR UPDATE`,
      [userId, profileId]
    );
    if (!profile.rows[0]) throw new CvProfileNotFoundError();

    await client.query(`DELETE FROM cv_profiles WHERE user_id = $1 AND id = $2`, [
      userId,
      profileId,
    ]);
    await client.query(
      `DELETE FROM cv_advices
       WHERE user_id = $1
         AND (profile_id = $2 OR (profile_id IS NULL AND split_part(profile_hash, ':', 1) = $3))`,
      [userId, profileId, profile.rows[0].content_hash]
    );

    if (profile.rows[0].is_default) {
      await client.query(
        `UPDATE cv_profiles SET is_default = true
         WHERE id = (
           SELECT id FROM cv_profiles WHERE user_id = $1
           ORDER BY updated_at DESC LIMIT 1
         )`,
        [userId]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Legacy endpoint: delete every CV and its advice. */
export async function deleteAllCvProfiles(userId: number): Promise<void> {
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
  profileId: number;
  profileHash: string;
  includeLetter: boolean;
  result: CvAdviceResult;
}): Promise<void> {
  await ensureDatabase();
  await db.query(
    `INSERT INTO cv_advices
       (user_id, offer_id, profile_id, profile_hash, result, model, include_letter)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
     ON CONFLICT (user_id, offer_id, profile_hash, include_letter) DO UPDATE SET
       profile_id = EXCLUDED.profile_id,
       result = EXCLUDED.result,
       model = EXCLUDED.model,
       created_at = NOW()`,
    [
      input.userId,
      input.offerId,
      input.profileId,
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
  const [profiles, quota] = await Promise.all([listCvProfiles(userId), getCvQuota(userId)]);
  const defaultProfile = profiles.find((profile) => profile.isDefault) ?? profiles[0] ?? null;

  return {
    configured: cvAiConfig.enabled && cvAiConfig.apiKey.length > 0,
    model: cvAiConfig.model,
    profiles: profiles.map(toMeta),
    defaultProfileId: defaultProfile?.id ?? null,
    quota,
  };
}
