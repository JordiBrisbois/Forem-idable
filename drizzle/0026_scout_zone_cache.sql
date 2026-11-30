CREATE TABLE "scout_zones" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"lat" text NOT NULL,
	"lon" text NOT NULL,
	"radius" integer NOT NULL,
	"categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"scrape_emails" boolean DEFAULT false NOT NULL,
	"job_id" bigint,
	"covered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scout_zones" ADD CONSTRAINT "scout_zones_job_id_scout_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."scout_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scout_zones_area_idx" ON "scout_zones" USING btree ("lat","lon");--> statement-breakpoint
CREATE INDEX "scout_zones_covered_idx" ON "scout_zones" USING btree ("covered_at");
--> statement-breakpoint
INSERT INTO "scout_zones" ("lat", "lon", "radius", "categories", "scrape_emails", "job_id", "covered_at")
SELECT j.lat, j.lon, j.radius, j.categories, j.scrape_emails, j.id,
       COALESCE(j.completed_at, j.created_at)
FROM "scout_jobs" j
WHERE j.status = 'completed'
  AND COALESCE(j.completed_at, j.created_at) > NOW() - INTERVAL '7 days'
  AND NOT EXISTS (
    SELECT 1 FROM "scout_zones" z WHERE z.job_id = j.id
  );