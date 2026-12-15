import { sql, type SQL } from "drizzle-orm";
import { ensureDatabase, orm } from "@/lib/server/db";
import { foremOfferStatsDaily } from "@/lib/server/schema";
import { getSyncState } from "@/lib/server/offers/repository";
import { classifyJobFamilies } from "@/lib/server/offers/taxonomy";
import { getRedisClient } from "@/lib/server/redis";
import {
  EMPTY_STATS_FILTERS,
  hasStatsFilters,
  statsFiltersKey,
  type OfferStatsFilters,
} from "@/lib/stats/filters";
import type {
  AdminQualityStats,
  OfferStats,
  CountEntry,
  DailyPoint,
  EmployerEntry,
  OfferStatsSnapshot,
  RegionalLanguages,
} from "@/lib/stats/types";

/**
 * Bump when the shape or the definition of an aggregate changes: snapshots
 * computed by an older version are ignored and rebuilt on the next visit.
 */
const OFFER_STATS_VERSION = 5;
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
  query: ReturnType<typeof sql>,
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
  query: ReturnType<typeof sql>,
): Promise<number> {
  const result = await db.execute<{ value: number }>(query);
  return Number(result.rows[0]?.value ?? 0);
}

/**
 * Counts offers per job family (see `JOB_FAMILIES`).
 *
 * The classification lives in the search lexicon, in TypeScript, so it cannot
 * run as a plain SQL aggregate. Distinct (title, metier) pairs are far fewer
 * than offers, so each pair is classified once and weighted by its offer count
 * instead of shipping the whole mirror to Node. An offer can match several
 * families and is counted once in each.
 */
async function computeJobFamilies(
  db: Awaited<ReturnType<typeof database>>,
  where: SQL,
): Promise<Record<string, number>> {
  const result = await db.execute<{ title: string; metier: string | null; count: number }>(sql`
    select title, metier, count(*)::int as count
    from forem_offers
    where true ${where}
    group by title, metier
  `);

  const record: Record<string, number> = {};
  for (const row of result.rows) {
    const count = Number(row.count);
    for (const family of classifyJobFamilies(row.title, row.metier)) {
      record[family] = (record[family] ?? 0) + count;
    }
  }
  return record;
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

const REGION_LABEL_PATTERN = /wallonie|flandre|vlaanderen|bruxelles|belgique|r[ée]gion/i;

function filterRegionLabels(record: Record<string, number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !REGION_LABEL_PATTERN.test(key)),
  );
}

/** SQL fragment restricting every aggregate to the selected filters. */
function filtersWhere(filters: OfferStatsFilters): SQL {
  const clauses: SQL[] = [];

  if (filters.contracts.length > 0) {
    const values = sql.join(
      filters.contracts.map((contract) => sql`${contract}`),
      sql`, `,
    );
    clauses.push(
      filters.excludeContracts
        ? sql`contract_type not in (${values})`
        : sql`contract_type in (${values})`,
    );
  }

  if (filters.region) {
    clauses.push(sql`${regionExpression()} = ${filters.region}`);
  }

  return clauses.length > 0 ? sql`and ${sql.join(clauses, sql` and `)}` : sql``;
}

async function computeLanguagesByRegion(
  db: Awaited<ReturnType<typeof database>>,
  where: SQL,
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
    where lang is not null and length(trim(lang)) > 0 ${where}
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

export async function computeTodaySnapshot(
  now = new Date(),
  filters: OfferStatsFilters = EMPTY_STATS_FILTERS,
): Promise<OfferStatsSnapshot> {
  const db = await database();
  // The day is computed once, from the caller, and used for every "today"
  // comparison: mixing it with the database clock made tests depend on the
  // runner timezone and could straddle midnight.
  const day = now.toISOString().slice(0, 10);
  const where = filtersWhere(filters);

  const [totalOffers, newOffers, publishedOffers, expiringSoon, detailsCached] = await Promise.all([
    scalar(db, sql`select count(*)::int as value from forem_offers where true ${where}`),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where first_seen_at::date = ${day}::date ${where}`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where publication_date::date = ${day}::date ${where}`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where ${expiringCondition(day)} ${where}`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offer_details where detail ->> 'source' = 'forem-detail-api'`,
    ),
  ]);

  const [byContract, byRegime, byRegion, bySector, byJobFamily, byLanguage, rawByCommune] =
    await Promise.all([
      groupCount(
        db,
        sql`select contract_type as key, count(*)::int as count from forem_offers where true ${where} group by 1 order by 2 desc limit ${TOP_SECTORS}`,
      ),
      groupCount(
        db,
        sql`select coalesce(nullif(trim(regime), ''), 'Non précisé') as key, count(*)::int as count
          from forem_offers where true ${where} group by 1 order by 2 desc`,
      ),
      groupCount(
        db,
        sql`select ${regionExpression()} as key, count(*)::int as count from forem_offers where true ${where} group by 1 order by 2 desc`,
      ),
      groupCount(
        db,
        // Sectors are stored accent- and case-stripped by the sync but the legacy
        // backfill only lower-cased them, so the same sector can exist twice
        // ("Autres services personnels" / "autres services personnels"). Grouping
        // on a normalised key merges those variants, and counting distinct offers
        // per key stops one offer with duplicated labels from being counted twice.
        sql`select key, count(*)::int as count
          from (
            select distinct offer_id,
              trim(regexp_replace(
                translate(lower(sector), 'àâäéèêëîïôöùûüçñ', 'aaaeeeeiioouuucn'),
                '\\s+', ' ', 'g'
              )) as key
            from forem_offers, unnest(sectors) as sector
            where length(trim(sector)) > 0 ${where}
          ) normalized
          where length(key) > 0
          group by 1 order by 2 desc limit ${TOP_SECTORS}`,
      ),
      computeJobFamilies(db, where),
      groupCount(
        db,
        sql`select lang as key, count(*)::int as count
          from forem_offers, unnest(languages) as lang
          where length(trim(lang)) > 0 ${where}
          group by 1 order by 2 desc limit ${TOP_SECTORS}`,
      ),
      groupCount(
        db,
        // `location_label` sometimes holds a region ("Wallonie") rather than a
        // commune; preferring the first locality and excluding region names keeps
        // the chart honest.
        sql`select initcap(coalesce(nullif(trim(localities[1]), ''), nullif(trim(location_label), ''))) as key,
                 count(*)::int as count
          from forem_offers
          where coalesce(localities[1], location_label) not ilike any (
                  array['%wallonie%', '%flandre%', '%vlaanderen%', '%bruxelles%', '%belgique%', '%region%', '%région%']
                )
            and length(trim(coalesce(nullif(trim(localities[1]), ''), nullif(trim(location_label), '')))) > 0
            ${where}
          group by 1 order by 2 desc limit ${TOP_COMMUNES}`,
      ),
    ]);

  // Belt and braces: the SQL already excludes region labels, but a locality
  // literally named after a region must never appear in the communes ranking.
  const byCommune = filterRegionLabels(rawByCommune);

  const employers = await db.execute<{ name: string; count: number }>(sql`
    select min(company) as name, count(*)::int as count
    from forem_offers
    where company is not null and length(trim(company)) > 0 ${where}
    group by lower(trim(company))
    order by 2 desc, 1 asc
    limit ${TOP_EMPLOYERS}
  `);

  const languagesByRegion = await computeLanguagesByRegion(db, where);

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
    byJobFamily,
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

  // Only the unfiltered view is the daily reference. Persisting a filtered
  // computation here overwrote it with a subset and made the contract chips
  // collapse to the two contracts of the last filtered visit.
  if (hasStatsFilters(filters)) {
    return snapshot;
  }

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
      byJobFamily,
      byLanguage,
      byCommune,
      topEmployers: snapshot.topEmployers,
      languagesByRegion,
      detailsCached,
      version: OFFER_STATS_VERSION,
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
        byJobFamily,
        byLanguage,
        byCommune,
        topEmployers: snapshot.topEmployers,
        languagesByRegion,
        detailsCached,
        version: OFFER_STATS_VERSION,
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
    .where(sql`${foremOfferStatsDaily.version} = ${OFFER_STATS_VERSION}`)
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
    byJobFamily: (row.byJobFamily ?? {}) as Record<string, number>,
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
      sql`select count(*)::int as value from forem_offer_details where detail ->> 'source' = 'forem-detail-api'`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where latitude is null or longitude is null`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where company is null or length(trim(company)) = 0`,
    ),
    scalar(db, sql`select count(*)::int as value from forem_offers where publication_date is null`),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where length(trim(location_label)) = 0`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where source_synced_at < now() - interval '36 hours'`,
    ),
    scalar(
      db,
      sql`select count(*)::int as value from forem_offers where ${expiringCondition(
        new Date().toISOString().slice(0, 10),
      )}`,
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
/** Publication rhythm limited to the selected filters (last `days` days). */
async function computeFilteredHistory(
  db: Awaited<ReturnType<typeof database>>,
  filters: OfferStatsFilters,
  now: Date,
  days = HISTORY_DAYS,
): Promise<DailyPoint[]> {
  const end = now.toISOString().slice(0, 10);
  const where = filtersWhere(filters);

  const result = await db.execute<{ day: string; count: number }>(sql`
    select publication_date::date as day, count(*)::int as count
    from forem_offers
    where publication_date is not null
      and publication_date::date > ${end}::date - ${days} * interval '1 day'
      and publication_date::date <= ${end}::date
      ${where}
    group by 1
  `);

  const counts = new Map(
    result.rows.map((row) => [String(row.day).slice(0, 10), Number(row.count)]),
  );
  const endDate = new Date(`${end}T12:00:00Z`);
  const points: DailyPoint[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(endDate.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
    points.push({
      day,
      newOffers: 0,
      publishedOffers: counts.get(day) ?? 0,
      totalOffers: null,
    });
  }

  return points;
}

/**
 * Public stats payload: memory first, then Redis when configured, then the
 * database.
 *
 * The aggregates already live in Postgres (or are computed once for a filter
 * combination), so the cache is a short amplification layer, not the source of
 * truth. Redis keys carry a version counter that `refreshOfferStats` increments,
 * which invalidates every filter variant at once without a SCAN. Without Redis
 * the memory cache alone degrades gracefully.
 */
const STATS_MEMORY_TTL_MS = 60_000;
const STATS_REDIS_TTL_SECONDS = 300;
const STATS_CACHE_VERSION_KEY = `forem:stats:v${OFFER_STATS_VERSION}:version`;
const statsMemoryCache = new Map<string, { at: number; value: OfferStats }>();

function statsRedisKey(version: string, filtersKey: string): string {
  return `forem:stats:v${OFFER_STATS_VERSION}:${version}:${filtersKey}`;
}

async function readStatsFromRedis(filtersKey: string): Promise<OfferStats | null> {
  try {
    const client = await getRedisClient();
    if (!client) return null;
    const version = (await client.get(STATS_CACHE_VERSION_KEY)) ?? "0";
    const raw = await client.get(statsRedisKey(version, filtersKey));
    return raw ? (JSON.parse(raw) as OfferStats) : null;
  } catch {
    return null;
  }
}

async function writeStatsToRedis(filtersKey: string, value: OfferStats): Promise<void> {
  try {
    const client = await getRedisClient();
    if (!client) return;
    const version = (await client.get(STATS_CACHE_VERSION_KEY)) ?? "0";
    await client.set(statsRedisKey(version, filtersKey), JSON.stringify(value), {
      EX: STATS_REDIS_TTL_SECONDS,
    });
  } catch {
    // Cache is optional: a Redis failure must never fail the page.
  }
}

async function computeStats(filters: OfferStatsFilters): Promise<OfferStats> {
  const now = new Date();

  if (!hasStatsFilters(filters)) {
    const snapshot = (await getLatestSnapshot()) ?? (await computeTodaySnapshot(now));
    return { snapshot, history: await getHistory() };
  }

  const db = await database();
  const [snapshot, history] = await Promise.all([
    computeTodaySnapshot(now, filters),
    computeFilteredHistory(db, filters, now),
  ]);

  return { snapshot, history };
}

export async function getOfferStatsCached(
  filters: OfferStatsFilters = EMPTY_STATS_FILTERS,
  ttlMs = STATS_MEMORY_TTL_MS,
): Promise<OfferStats> {
  const key = statsFiltersKey(filters);
  const memory = statsMemoryCache.get(key);
  if (memory && Date.now() - memory.at < ttlMs) return memory.value;

  const redis = await readStatsFromRedis(key);
  if (redis) {
    statsMemoryCache.set(key, { at: Date.now(), value: redis });
    return redis;
  }

  const value = await computeStats(filters);
  statsMemoryCache.set(key, { at: Date.now(), value });
  await writeStatsToRedis(key, value);
  return value;
}

export async function invalidateOfferStatsCache(): Promise<void> {
  statsMemoryCache.clear();
  try {
    const client = await getRedisClient();
    await client?.incr(STATS_CACHE_VERSION_KEY);
  } catch {
    // Best effort: the version bump only shortens staleness for other instances.
  }
}
