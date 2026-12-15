import { sql } from "drizzle-orm";
import { customType } from "drizzle-orm/pg-core";
import {
  boolean,
  bigint,
  bigserial,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

export const userSearchHistory = pgTable(
  "user_search_history",
  {
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entryId: text("entry_id").notNull(),
    position: integer("position").notNull().default(0),
    entry: jsonb("entry").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.entryId] }),
    userPositionIdx: index("user_search_history_user_position_idx").on(
      table.userId,
      table.position,
    ),
  }),
);

/** Admin-curated featured searches displayed on the homepage. */

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const foremOffers = pgTable(
  "forem_offers",
  {
    offerId: text("offer_id").primaryKey(),
    title: text("title").notNull(),
    company: text("company"),
    contractType: text("contract_type").notNull().default("AUTRE"),
    contractTypeRaw: text("contract_type_raw"),
    region: text("region"),
    localities: text("localities")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    postalCodes: text("postal_codes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Display form of `localities` ("Namur, Beez"); search keys stay lower-cased. */
    locationLabel: text("location_label").notNull().default(""),
    metier: text("metier"),
    /** Work regime as published ("Temps plein", "Temps partiel", …). */
    regime: text("regime"),
    /** Lower-cased sectors and language labels, used as filter keys. */
    sectors: text("sectors")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    languages: text("languages")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Normalised `experiencerequise` label ("2 ans", "Moins de 2 ans", …). */
    experienceRequired: text("experience_required"),
    /** Lower-cased `niveauxetudes` labels, used as filter keys. */
    educationLevels: text("education_levels")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Heuristic from title/metier/regime: "télétravail", "remote", "hybride". */
    remote: boolean("remote").notNull().default(false),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    publicationDate: timestamp("publication_date", { withTimezone: true }),
    url: text("url").notNull(),
    /** Lower-cased haystack for keyword search (title, company, metier, places). */
    searchText: text("search_text").notNull().default(""),
    /** Generated French full-text vector used by keyword search (GIN-indexed). */
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`to_tsvector('french', "search_text")`,
    ),
    /**
     * Title + metier only. Family/role expansion matches here, so an employer
     * name or a locality cannot pull an unrelated trade into "informatique".
     */
    roleVector: tsvector("role_vector").generatedAlwaysAs(
      sql`to_tsvector('french', immutable_unaccent(coalesce("title", '') || ' ' || coalesce("metier", '')))`,
    ),
    /**
     * Agency duplicates share title, place, metier and contract. Short generic
     * titles ("Chauffeur") fall back to their own id so two different jobs in
     * the same city are not merged. Used to keep one canonical row in search.
     */
    duplicateKey: text("duplicate_key").generatedAlwaysAs(sql`
      CASE
        WHEN array_length(
          regexp_split_to_array(
            trim(regexp_replace(title, '\\s*\\((H/F/X|h/f/x)\\)\\s*', '', 'g')),
            '\\s+'
          ),
          1
        ) >= 2
        THEN md5(
          lower(trim(regexp_replace(title, '\\s*\\((H/F/X|h/f/x)\\)\\s*', '', 'g')))
          || '|' || lower(location_label)
          || '|' || lower(coalesce(metier, ''))
          || '|' || contract_type
        )
        ELSE offer_id
      END
    `),
    /** Full upstream record, so offer details and new fields need no refetch. */
    payload: jsonb("payload")
      .notNull()
      .default(sql`'{}'::jsonb`),
    /**
     * Set once, on first insert: lets the UI show "new since your last visit"
     * without a second table, and survives re-syncs (upserts keep it).
     */
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    sourceSyncedAt: timestamp("source_synced_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    contractTypeIdx: index("forem_offers_contract_type_idx").on(table.contractType),
    publicationIdx: index("forem_offers_publication_idx").on(table.publicationDate),
    regionIdx: index("forem_offers_region_idx").on(table.region),
    regimeIdx: index("forem_offers_regime_idx").on(table.regime),
    experienceIdx: index("forem_offers_experience_idx").on(table.experienceRequired),
    remoteIdx: index("forem_offers_remote_idx").on(table.remote),
    firstSeenIdx: index("forem_offers_first_seen_idx").on(table.firstSeenAt),
    searchVectorIdx: index("forem_offers_search_vector_idx").using("gin", table.searchVector),
    roleVectorIdx: index("forem_offers_role_vector_idx").using("gin", table.roleVector),
    duplicateKeyIdx: index("forem_offers_duplicate_key_idx").on(table.duplicateKey),
  }),
);

/** Single-row bookkeeping for the offers mirror, so a failed sync is visible. */
export const foremOffersSyncState = pgTable("forem_offers_sync_state", {
  id: text("id").primaryKey(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull().default("running"),
  recordsSynced: integer("records_synced").notNull().default(0),
  errorMessage: text("error_message"),
});

/** Scout discovery jobs (Overpass API + email scraping) with status tracking. */
export const scoutJobs = pgTable(
  "scout_jobs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    query: text("query").notNull(),
    lat: text("lat").notNull(),
    lon: text("lon").notNull(),
    radius: integer("radius").notNull(),
    categories: jsonb("categories")
      .notNull()
      .default(sql`'[]'::jsonb`),
    scrapeEmails: boolean("scrape_emails").notNull().default(false),
    totalSteps: integer("total_steps").notNull().default(0),
    completedSteps: integer("completed_steps").notNull().default(0),
    resultCount: integer("result_count").notNull().default(0),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => ({
    userStatusIdx: index("scout_jobs_user_status_idx").on(table.userId, table.status),
    createdAtIdx: index("scout_jobs_created_at_idx").on(table.createdAt),
  }),
);

/** Scout result rows (discovered companies/emails) linked to a scout job. */
export const scoutResults = pgTable(
  "scout_results",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    jobId: bigint("job_id", { mode: "number" })
      .notNull()
      .references(() => scoutJobs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull().default("?"),
    email: text("email"),
    website: text("website"),
    phone: text("phone"),
    address: text("address"),
    lat: text("lat"),
    lon: text("lon"),
    town: text("town"),
    emailSource: text("email_source").notNull().default(""),
    allEmails: jsonb("all_emails")
      .notNull()
      .default(sql`'[]'::jsonb`),
    osmId: bigint("osm_id", { mode: "number" }),
    /** Global company this result points to; null for legacy rows. */
    companyId: bigint("company_id", { mode: "number" }).references(() => scoutCompanies.id, {
      onDelete: "set null",
    }),
    /** True when a contact from a previous exploration was reused. */
    shared: boolean("shared").notNull().default(false),
  },
  (table) => ({
    jobIdIdx: index("scout_results_job_id_idx").on(table.jobId),
    emailIdx: index("scout_results_email_idx").on(table.email),
    osmIdIdx: index("scout_results_osm_id_idx").on(table.osmId),
    companyIdx: index("scout_results_company_idx").on(table.companyId),
  }),
);

/** Cached company contact data from email scraping (deduped by OSM ID). */
export const companyCache = pgTable(
  "company_cache",
  {
    osmId: bigint("osm_id", { mode: "number" }).primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull().default("?"),
    email: text("email"),
    website: text("website"),
    phone: text("phone"),
    address: text("address"),
    lat: text("lat"),
    lon: text("lon"),
    town: text("town"),
    emailSource: text("email_source").notNull().default(""),
    allEmails: jsonb("all_emails")
      .notNull()
      .default(sql`'[]'::jsonb`),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    websiteIdx: index("company_cache_website_idx").on(table.website),
    scrapedAtIdx: index("company_cache_scraped_at_idx").on(table.scrapedAt),
  }),
);

/**
 * Saved search that emails new matching offers.
 *
 * GDPR: the row only exists after an explicit opt-in (the UI posts from an
 * authenticated user), carries the consent timestamp, a single-purpose
 * unsubscribe token, and is deleted with the account (cascade).
 */
export const jobAlerts = pgTable(
  "job_alerts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull().default(""),
    keywords: text("keywords")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    locations: jsonb("locations")
      .notNull()
      .default(sql`'[]'::jsonb`),
    booleanMode: text("boolean_mode").notNull().default("OR"),
    goal: text("goal").notNull().default("job"),
    contractTypes: text("contract_types")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    regimes: text("regimes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    sectors: text("sectors")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    languages: text("languages")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    frequency: text("frequency").notNull().default("daily"),
    isActive: boolean("is_active").notNull().default(true),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    unsubscribeToken: text("unsubscribe_token").notNull().unique(),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index("job_alerts_user_idx").on(table.userId),
    activeIdx: index("job_alerts_active_idx").on(table.isActive, table.frequency),
  }),
);

/**
 * On-demand detail of one offer, cached after the first visit.
 *
 * The ODWB dataset only carries the structured summary; the full text lives
 * behind the Forem front-end endpoint. Fetching it per visit would hammer a
 * third party, so the normalised result (a few KB, no logo) is kept here and
 * refreshed when it gets old.
 */
export const foremOfferDetails = pgTable("forem_offer_details", {
  offerId: text("offer_id")
    .primaryKey()
    .references(() => foremOffers.offerId, { onDelete: "cascade" }),
  detail: jsonb("detail").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One daily snapshot of the offers mirror, written at the end of a sync.
 *
 * The stats page reads these rows instead of scanning 24 000 offers on each
 * visit: a year of history is a few hundred kilobytes. `total_offers` is null
 * for backfilled days, because the mirror only knows the offers it still holds
 * (removed offers are pruned).
 */
export const foremOfferStatsDaily = pgTable("forem_offer_stats_daily", {
  day: date("day", { mode: "string" }).primaryKey(),
  totalOffers: integer("total_offers"),
  newOffers: integer("new_offers").notNull().default(0),
  publishedOffers: integer("published_offers").notNull().default(0),
  expiringSoon: integer("expiring_soon").notNull().default(0),
  byContract: jsonb("by_contract")
    .notNull()
    .default(sql`'{}'::jsonb`),
  byRegime: jsonb("by_regime")
    .notNull()
    .default(sql`'{}'::jsonb`),
  byRegion: jsonb("by_region")
    .notNull()
    .default(sql`'{}'::jsonb`),
  bySector: jsonb("by_sector")
    .notNull()
    .default(sql`'{}'::jsonb`),
  byJobFamily: jsonb("by_job_family")
    .notNull()
    .default(sql`'{}'::jsonb`),
  byLanguage: jsonb("by_language")
    .notNull()
    .default(sql`'{}'::jsonb`),
  byCommune: jsonb("by_commune")
    .notNull()
    .default(sql`'{}'::jsonb`),
  topEmployers: jsonb("top_employers")
    .notNull()
    .default(sql`'[]'::jsonb`),
  languagesByRegion: jsonb("languages_by_region")
    .notNull()
    .default(sql`'[]'::jsonb`),
  detailsCached: integer("details_cached").notNull().default(0),
  /** Aggregate-definition version; older snapshots are ignored and recomputed. */
  version: integer("version").notNull().default(1),
  computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
});
/* -------------------------------------------------------------------------- */
/* Better Auth tables                                                          */
/* -------------------------------------------------------------------------- */

/** One row per credential (password) or external provider for a user. */
/**
 * Co-occurrence lexicon learned from the mirror's titles and metiers.
 *
 * Curated families cover the broad searches; this table lets an unknown trade
 * ("macon", "secretaire", "chauffeur") pick up its neighbours (maconnerie,
 * secretariat, transport) without maintaining every synonym by hand. It is
 * rebuilt after each sync by `rebuild_offer_search_neighbors()`.
 */
export const offerSearchNeighbors = pgTable(
  "offer_search_neighbors",
  {
    term: text("term").notNull(),
    neighbor: text("neighbor").notNull(),
    score: real("score").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.term, table.neighbor] }),
    termIdx: index("offer_search_neighbors_term_idx").on(table.term),
  }),
);
/** Global, user-independent company discovered through Scout. */
export const scoutCompanies = pgTable(
  "scout_companies",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    osmId: bigint("osm_id", { mode: "number" }).unique(),
    domain: text("domain"),
    name: text("name").notNull(),
    type: text("type").notNull().default("?"),
    website: text("website"),
    phone: text("phone"),
    address: text("address"),
    lat: text("lat"),
    lon: text("lon"),
    town: text("town"),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    domainIdx: index("scout_companies_domain_idx").on(table.domain),
    townIdx: index("scout_companies_town_idx").on(table.town),
  }),
);

/** Emails known for a global company, deduplicated per address. */
export const scoutCompanyContacts = pgTable(
  "scout_company_contacts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    companyId: bigint("company_id", { mode: "number" })
      .notNull()
      .references(() => scoutCompanies.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    source: text("source").notNull().default(""),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyEmailIdx: uniqueIndex("scout_company_contacts_company_email_idx").on(
      table.companyId,
      table.email,
    ),
    emailIdx: index("scout_company_contacts_email_idx").on(table.email),
  }),
);

/** Companies attached to a mission, so a mission can list its results. */
export const scoutMissionCompanies = pgTable(
  "scout_mission_companies",
  {
    jobId: bigint("job_id", { mode: "number" })
      .notNull()
      .references(() => scoutJobs.id, { onDelete: "cascade" }),
    companyId: bigint("company_id", { mode: "number" })
      .notNull()
      .references(() => scoutCompanies.id, { onDelete: "cascade" }),
    discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.jobId, table.companyId] }),
    companyIdx: index("scout_mission_companies_company_idx").on(table.companyId),
  }),
);
/** A completed zone whose results can be reused for a nearby mission. */
export const scoutZones = pgTable(
  "scout_zones",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    lat: text("lat").notNull(),
    lon: text("lon").notNull(),
    radius: integer("radius").notNull(),
    categories: jsonb("categories")
      .notNull()
      .default(sql`'[]'::jsonb`),
    scrapeEmails: boolean("scrape_emails").notNull().default(false),
    jobId: bigint("job_id", { mode: "number" }).references(() => scoutJobs.id, {
      onDelete: "cascade",
    }),
    coveredAt: timestamp("covered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    areaIdx: index("scout_zones_area_idx").on(table.lat, table.lon),
    coveredIdx: index("scout_zones_covered_idx").on(table.coveredAt),
  }),
);
/** Successful geocoding results, cached to respect Nominatim/Photon quotas. */
export const scoutGeocodeCache = pgTable(
  "scout_geocode_cache",
  {
    query: text("query").primaryKey(),
    displayName: text("display_name").notNull(),
    lat: text("lat").notNull(),
    lon: text("lon").notNull(),
    provider: text("provider").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    fetchedIdx: index("scout_geocode_cache_fetched_idx").on(table.fetchedAt),
  }),
);
