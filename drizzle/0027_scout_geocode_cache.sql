CREATE TABLE "scout_geocode_cache" (
	"query" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"lat" text NOT NULL,
	"lon" text NOT NULL,
	"provider" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "scout_geocode_cache_fetched_idx" ON "scout_geocode_cache" USING btree ("fetched_at");