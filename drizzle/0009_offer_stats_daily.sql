CREATE TABLE "forem_offer_stats_daily" (
	"day" date PRIMARY KEY NOT NULL,
	"total_offers" integer,
	"new_offers" integer DEFAULT 0 NOT NULL,
	"published_offers" integer DEFAULT 0 NOT NULL,
	"expiring_soon" integer DEFAULT 0 NOT NULL,
	"by_contract" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"by_regime" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"by_region" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"by_sector" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"by_language" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"by_commune" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"top_employers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"languages_by_region" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"details_cached" integer DEFAULT 0 NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
