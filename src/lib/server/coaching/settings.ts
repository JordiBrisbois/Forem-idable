import "server-only";
import { db, ensureDatabase } from "@/lib/server/db";
import { NotFoundError } from "@/lib/server/errors";
import { notifyCoachingSettingsChanged } from "@/lib/server/realtimePublishers";

export interface InstanceSettings {
  id: number;
  name: string;
  locale: string;
  timezone: string;
  vocabulary: Record<string, string>;
  modules: Record<string, boolean>;
}

export interface ProgramRecord {
  id: number;
  name: string;
  description: string;
  status: "active" | "archived";
  createdAt: string;
}

export async function getInstanceSettings(): Promise<InstanceSettings> {
  await ensureDatabase();
  const result = await db.query<{
    id: number;
    name: string;
    locale: string;
    timezone: string;
    vocabulary: Record<string, string>;
    modules: Record<string, boolean>;
  }>(`SELECT id, name, locale, timezone, vocabulary, modules FROM instance_settings WHERE id = 1`);
  const row = result.rows[0];
  return {
    id: row?.id ?? 1,
    name: row?.name ?? "Forem-idable",
    locale: row?.locale ?? "fr-BE",
    timezone: row?.timezone ?? "Europe/Brussels",
    vocabulary: row?.vocabulary ?? {},
    modules: row?.modules ?? {},
  };
}

export async function updateInstanceSettings(input: {
  name: string;
  locale: string;
  timezone: string;
  vocabulary: Record<string, string>;
}): Promise<InstanceSettings> {
  await ensureDatabase();
  await db.query(
    `INSERT INTO instance_settings (id, name, locale, timezone, vocabulary, updated_at)
     VALUES (1, $1, $2, $3, $4::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       locale = EXCLUDED.locale,
       timezone = EXCLUDED.timezone,
       vocabulary = EXCLUDED.vocabulary,
       updated_at = NOW()`,
    [input.name, input.locale, input.timezone, JSON.stringify(input.vocabulary)],
  );
  void notifyCoachingSettingsChanged();

  return getInstanceSettings();
}

export async function listPrograms(): Promise<ProgramRecord[]> {
  await ensureDatabase();
  const result = await db.query<{
    id: number;
    name: string;
    description: string;
    status: "active" | "archived";
    created_at: string;
  }>(`SELECT id, name, description, status, created_at FROM programs ORDER BY status, name`);
  return result.rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    description: row.description,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function createProgram(input: {
  name: string;
  description: string;
  actorId: number;
}): Promise<ProgramRecord> {
  await ensureDatabase();
  const result = await db.query<{
    id: number;
    name: string;
    description: string;
    status: "active" | "archived";
    created_at: string;
  }>(
    `INSERT INTO programs (name, description, status, created_by)
     VALUES ($1, $2, 'active', $3)
     RETURNING id, name, description, status, created_at`,
    [input.name, input.description, input.actorId],
  );
  const row = result.rows[0];

  void notifyCoachingSettingsChanged();

  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function updateProgram(input: {
  id: number;
  name?: string;
  description?: string;
  status?: "active" | "archived";
}): Promise<ProgramRecord> {
  await ensureDatabase();
  const result = await db.query<{
    id: number;
    name: string;
    description: string;
    status: "active" | "archived";
    created_at: string;
  }>(
    `UPDATE programs SET
       name = COALESCE($2, name),
       description = COALESCE($3, description),
       status = COALESCE($4, status),
       updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, description, status, created_at`,
    [input.id, input.name ?? null, input.description ?? null, input.status ?? null],
  );
  const row = result.rows[0];
  if (!row) throw new NotFoundError("Programme introuvable.");

  void notifyCoachingSettingsChanged();

  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  };
}
export interface JourneyStageRecord {
  key: string;
  label: string;
  position: number;
  category: string;
  isActive: boolean;
}

export async function listJourneyStages(): Promise<JourneyStageRecord[]> {
  await ensureDatabase();
  const result = await db.query<{
    key: string;
    label: string;
    position: number;
    category: string;
    is_active: boolean;
  }>(`SELECT key, label, position, category, is_active FROM journey_stages ORDER BY position, key`);
  return result.rows.map((row) => ({
    key: row.key,
    label: row.label,
    position: Number(row.position),
    category: row.category,
    isActive: row.is_active,
  }));
}

export async function updateJourneyStages(
  stages: Array<{ key: string; label: string; position: number; category: string }>,
): Promise<JourneyStageRecord[]> {
  await ensureDatabase();
  for (const stage of stages) {
    await db.query(
      `UPDATE journey_stages
       SET label = $2, position = $3, category = $4, updated_at = NOW()
       WHERE key = $1`,
      [stage.key, stage.label, stage.position, stage.category],
    );
  }

  void notifyCoachingSettingsChanged();

  return listJourneyStages();
}
