import { sql } from "drizzle-orm";
import { ensureDatabase, orm } from "@/lib/server/db";
import { foremOfferStatsDaily } from "@/lib/server/schema";
import { getSyncState } from "@/lib/server/offers/repository";
import type {
  AdminQualityStats,
  OfferStats,
  CountEntry,
  DailyPoint,
  EmployerEntry,
  OfferStatsSnapshot,
  RegionalLanguages,
} from "@/lib/stats/types";

const HISTORY_DAYS = 90;
const TOP_SECTORS = 20;
const TOP_COMMUNES = 15;
const TOP_EMPLOYERS = 10;

async function database() {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");
  return orm;
}

async function groupCount(
  db: Awaited<ReturnType<typeof database>>,
  query: ReturnType<typeof sql>
): Promise<Record<string, number>> {
  const result = await db.execute<{ key: string | null; count: number }>(query);
  const record: Record<string, number> = {};

  for (const row of result.rows) {
    const key = (row.key ?? "").trim();
    if (!key) continue;
    record[key] = (record[key] ?? 0) + Number(row.count);
  }

  return record;
}

async function scalar(
  db: Awaited<ReturnType<typeof database>>,
  query: ReturnType<typeof sql>
): Promise<number> {
  const result = await db.execute<{ value: number }>(query);
  return Number(result.rows[0]?.value ?? 0);
}

function regionExpression() {
  return sql`case
    when region ilike '%wallonne%' then 'Wallonie'
    when region ilike '%flamande%' or region ilike '%vlaanderen%' then 'Flandre'
    when region ilike '%bruxelles%' then 'Bruxelles-Capitale'
    else 'Non précisé'
  end`;
}

/** Offers whose published end date falls within the next seven days. */
function expiringCondition(day: string) {
  return sql`(
    ((payload ->> 'datefindiffusion') ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$'
      and to_date(payload ->> 'datefindiffusion', 'DD/MM/YYYY') between ${day}::date and ${day}::date + 7)
    or
    ((payload ->> 'datefindiffusion') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and (payload ->> 'datefindiffusion')::date between ${day}::date and ${day}::date + 7)
  )`;
}

async function computeLanguagesByRegion(
  db: Awaited<ReturnType<typeof database>>
): Promise<RegionalLanguages[]> {
  const result = await db.execute<{
    region: string;
    language: string | null;
    count: number;
  }>(sql`
    select ${regionExpression()} as region,
           lang as language,
           count(*)::int as count
    from forem_offers,
         unnest(languages) as lang
    where lang is not null and length(trim(lang)) > 0
    group by 1, 2
    order by 1, 3 desc
  `);

  const regions = new Map<string, { total: number; languages: CountEntry[] }>();

  for (const row of result.rows) {
    const region = row.region ?? "Non précisé";
    const entry = regions.get(region) ?? { total: 0, languages: [] };
    const count = Number(row.count);
    entry.total += count;
    entry.languages.push({ key: row.language ?? "", count });
    regions.set(region, entry);
  }

  return [...regions.entries()]
    .map(([region, entry]) => ({
      region,
      total: entry.total,
      // Three languages per region keep the grouped chart readable.
      languages: entry.languages.slice(0, 3),
    }))
    .sort((a, b) => b.total - a.total);
}

export async function computeTodaySnapshot(now = new Date()): Promise<OfferStatsSnapshot> {
  const db = await database();
  // The day is computed once, from the caller, and used for every "today"
  // comparison: mixing it with the database clock made tests depend on the
  // runner timezone and could straddle midnight.
  const day = now.toISOString().slice(0, 10);

  const [totalOffers, newOffers, publishedOffers, expiringSoon, detailsCached] = await Promise.all([
    scalar(db, sql`select count(*)::int as value from forem_offers`),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where first_seen_at::date = ${day}::date`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where publication_date::date = ${day}::date`
    ),
    scalar(db, sql`select count(*)::int as value from forem_offers where ${expiringCondition(day)}`),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offer_details where detail ->> 'source' = 'forem-detail-api'`
    ),
  ]);

  const [byContract, byRegime, byRegion, bySector, byLanguage, byCommune] = await Promise.all([
    groupCount(
      db,
      sql`select contract_type as key, count(*)::int as count from forem_offers group by 1 order by 2 desc limit ${TOP_SECTORS}`
    ),
    groupCount(
      db,
      sql`select coalesce(nullif(trim(regime), ''), 'Non précisé') as key, count(*)::int as count
          from forem_offers group by 1 order by 2 desc`
    ),
    groupCount(
      db,
      sql`select ${regionExpression()} as key, count(*)::int as count from forem_offers group by 1 order by 2 desc`
    ),
    groupCount(
      db,
      sql`select sector as key, count(*)::int as count
          from forem_offers, unnest(sectors) as sector
          where length(trim(sector)) > 0
          group by 1 order by 2 desc limit ${TOP_SECTORS}`
    ),
    groupCount(
      db,
      sql`select lang as key, count(*)::int as count
          from forem_offers, unnest(languages) as lang
          where length(trim(lang)) > 0
          group by 1 order by 2 desc limit ${TOP_SECTORS}`
    ),
    groupCount(
      db,
      sql`select nullif(trim(location_label), '') as key, count(*)::int as count
          from forem_offers
          where length(trim(location_label)) > 0
          group by 1 order by 2 desc limit ${TOP_COMMUNES}`
    ),
  ]);

  const employers = await db.execute<{ name: string; count: number }>(sql`
    select company as name, count(*)::int as count
    from forem_offers
    where company is not null and length(trim(company)) > 0
    group by 1
    order by 2 desc, 1 asc
    limit ${TOP_EMPLOYERS}
  `);

  const languagesByRegion = await computeLanguagesByRegion(db);

  const snapshot: OfferStatsSnapshot = {
    day,
    totalOffers,
    newOffers,
    publishedOffers,
    expiringSoon,
    byContract,
    byRegime,
    byRegion,
    bySector,
    byLanguage,
    byCommune,
    topEmployers: employers.rows.map((row) => ({
      name: row.name,
      count: Number(row.count),
    })),
    languagesByRegion,
    detailsCached,
    computedAt: now.toISOString(),
  };

  await db
    .insert(foremOfferStatsDaily)
    .values({
      day,
      totalOffers,
      newOffers,
      publishedOffers,
      expiringSoon,
      byContract,
      byRegime,
      byRegion,
      bySector,
      byLanguage,
      byCommune,
      topEmployers: snapshot.topEmployers,
      languagesByRegion,
      detailsCached,
      computedAt: now,
    })
    .onConflictDoUpdate({
      target: foremOfferStatsDaily.day,
      set: {
        totalOffers,
        newOffers,
        publishedOffers,
        expiringSoon,
        byContract,
        byRegime,
        byRegion,
        bySector,
        byLanguage,
        byCommune,
        topEmployers: snapshot.topEmployers,
        languagesByRegion,
        detailsCached,
        computedAt: now,
      },
    });

  return snapshot;
}

/**
 * Fills the missing past days with what the mirror can still know.
 *
 * `new_offers` counts offers whose `first_seen_at` falls on that day and
 * `published_offers` those published that day. `total_offers` stays null for
 * backfilled days: offers removed from the export are pruned, so the historical
 * stock cannot be reconstructed honestly.
 */
export async function backfillHistory(days = HISTORY_DAYS, endDay = new Date()): Promise<void> {
  const db = await database();
  const end = endDay.toISOString().slice(0, 10);

  // Two scans (grouped once) instead of a correlated subquery per day: the
  // backfill runs on the first visit to /stats and must stay cheap.
  await db.execute(sql`
    with days as (
      select generate_series(
        ${end}::date - ${days} * interval '1 day',
        ${end}::date - interval '1 day',
        interval '1 day'
      )::date as day
    ),
    fresh as (
      select first_seen_at::date as day, count(*)::int as total
      from forem_offers
      group by 1
    ),
    published as (
      select publication_date::date as day, count(*)::int as total
      from forem_offers
      where publication_date is not null
      group by 1
    )
    insert into forem_offer_stats_daily (day, new_offers, published_offers)
    select days.day,
           coalesce(fresh.total, 0),
           coalesce(published.total, 0)
    from days
    left join fresh on fresh.day = days.day
    left join published on published.day = days.day
    on conflict (day) do nothing
  `);
}

/** Recomputes today and fills any missing history; safe to call repeatedly. */
export async function refreshOfferStats(now = new Date()): Promise<OfferStatsSnapshot> {
  await backfillHistory(HISTORY_DAYS, now);
  const snapshot = await computeTodaySnapshot(now);
  invalidateOfferStatsCache();
  return snapshot;
}

export async function getLatestSnapshot(): Promise<OfferStatsSnapshot | null> {
  const db = await database();
  const [row] = await db
    .select()
    .from(foremOfferStatsDaily)
    .orderBy(sql`${foremOfferStatsDaily.day} desc`)
    .limit(1);

  if (!row) return null;

  return {
    day: row.day,
    totalOffers: row.totalOffers,
    newOffers: row.newOffers,
    publishedOffers: row.publishedOffers,
    expiringSoon: row.expiringSoon,
    byContract: (row.byContract ?? {}) as Record<string, number>,
    byRegime: (row.byRegime ?? {}) as Record<string, number>,
    byRegion: (row.byRegion ?? {}) as Record<string, number>,
    bySector: (row.bySector ?? {}) as Record<string, number>,
    byLanguage: (row.byLanguage ?? {}) as Record<string, number>,
    byCommune: (row.byCommune ?? {}) as Record<string, number>,
    topEmployers: (row.topEmployers ?? []) as EmployerEntry[],
    languagesByRegion: (row.languagesByRegion ?? []) as RegionalLanguages[],
    detailsCached: row.detailsCached,
    computedAt: row.computedAt.toISOString(),
  };
}

export async function getHistory(days = HISTORY_DAYS): Promise<DailyPoint[]> {
  const db = await database();
  const rows = await db
    .select({
      day: foremOfferStatsDaily.day,
      newOffers: foremOfferStatsDaily.newOffers,
      publishedOffers: foremOfferStatsDaily.publishedOffers,
      totalOffers: foremOfferStatsDaily.totalOffers,
    })
    .from(foremOfferStatsDaily)
    .orderBy(sql`${foremOfferStatsDaily.day} asc`);

  return rows.slice(Math.max(0, rows.length - days));
}

/**
 * Data-quality counters for the admin page.
 *
 * They are computed live (a handful of indexed counts on 24k rows) because they
 * must reflect the mirror as it is right now, not yesterday's snapshot.
 */
export async function getAdminQualityStats(): Promise<AdminQualityStats> {
  const db = await database();

  const [
    totalOffers,
    detailsCached,
    missingCoordinates,
    missingCompany,
    missingPublicationDate,
    missingLocation,
    staleOffers,
    expiringSoon,
  ] = await Promise.all([
    scalar(db, sql`select count(*)::int as value from forem_offers`),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offer_details where detail ->> 'source' = 'forem-detail-api'`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where latitude is null or longitude is null`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where company is null or length(trim(company)) = 0`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where publication_date is null`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where length(trim(location_label)) = 0`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where source_synced_at < now() - interval '36 hours'`
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where ${expiringCondition(
        new Date().toISOString().slice(0, 10)
      )}`
    ),
  ]);

  const sync = await getSyncState();
  const lastSyncAt = sync?.finishedAt ? new Date(sync.finishedAt) : null;
  const ageMinutes = lastSyncAt
    ? Math.max(0, Math.round((Date.now() - lastSyncAt.getTime()) / 60000))
    : null;

  return {
    totalOffers,
    detailsCached,
    missingCoordinates,
    missingCompany,
    missingPublicationDate,
    missingLocation,
    staleOffers,
    expiringSoon,
    lastSyncAt: lastSyncAt ? lastSyncAt.toISOString() : null,
    lastSyncStatus: sync?.status ?? null,
    ageMinutes,
  };
}
/**
 * Short-lived in-process cache for the public stats payload.
 *
 * The data is already precomputed in Postgres (two tiny reads), so Redis would
 * add an invalidation problem for no measurable gain on a single instance. A
 * minute of staleness is irrelevant for daily aggregates; `refreshOfferStats`
 * clears it so an admin recompute is visible immediately.
 */
const PUBLIC_STATS_TTL_MS = 60_000;
let publicStatsCache: { at: number; value: OfferStats } | null = null;

export async function getOfferStatsCached(ttlMs = PUBLIC_STATS_TTL_MS): Promise<OfferStats> {
  if (publicStatsCache && Date.now() - publicStatsCache.at < ttlMs) {
    return publicStatsCache.value;
  }

  const [snapshot, history] = await Promise.all([getLatestSnapshot(), getHistory()]);
  const value: OfferStats = { snapshot, history };
  publicStatsCache = { at: Date.now(), value };
  return value;
}

export function invalidateOfferStatsCache(): void {
  publicStatsCache = null;
}