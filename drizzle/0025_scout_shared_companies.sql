CREATE TABLE "scout_companies" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"osm_id" bigint,
	"domain" text,
	"name" text NOT NULL,
	"type" text DEFAULT '?' NOT NULL,
	"website" text,
	"phone" text,
	"address" text,
	"lat" text,
	"lon" text,
	"town" text,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scout_companies_osm_id_unique" UNIQUE("osm_id")
);
--> statement-breakpoint
CREATE TABLE "scout_company_contacts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"company_id" bigint NOT NULL,
	"email" text NOT NULL,
	"source" text DEFAULT '' NOT NULL,
	"scraped_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scout_mission_companies" (
	"job_id" bigint NOT NULL,
	"company_id" bigint NOT NULL,
	"discovered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scout_mission_companies_job_id_company_id_pk" PRIMARY KEY("job_id","company_id")
);
--> statement-breakpoint
ALTER TABLE "scout_results" ADD COLUMN "company_id" bigint;--> statement-breakpoint
ALTER TABLE "scout_results" ADD COLUMN "shared" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "scout_company_contacts" ADD CONSTRAINT "scout_company_contacts_company_id_scout_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."scout_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_mission_companies" ADD CONSTRAINT "scout_mission_companies_job_id_scout_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."scout_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_mission_companies" ADD CONSTRAINT "scout_mission_companies_company_id_scout_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."scout_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scout_companies_domain_idx" ON "scout_companies" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "scout_companies_town_idx" ON "scout_companies" USING btree ("town");--> statement-breakpoint
CREATE UNIQUE INDEX "scout_company_contacts_company_email_idx" ON "scout_company_contacts" USING btree ("company_id","email");--> statement-breakpoint
CREATE INDEX "scout_company_contacts_email_idx" ON "scout_company_contacts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "scout_mission_companies_company_idx" ON "scout_mission_companies" USING btree ("company_id");--> statement-breakpoint
ALTER TABLE "scout_results" ADD CONSTRAINT "scout_results_company_id_scout_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."scout_companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scout_results_company_idx" ON "scout_results" USING btree ("company_id");
--> statement-breakpoint
INSERT INTO "scout_companies" (
  "osm_id", "domain", "name", "type", "website", "phone", "address", "lat", "lon", "town",
  "first_seen_at", "last_seen_at", "updated_at"
)
SELECT
  osm_id,
  nullif(lower(split_part(regexp_replace(website, '^https?://', ''), '/', 1)), ''),
  name, type, website, phone, address, lat, lon, town,
  created_at, updated_at, updated_at
FROM "company_cache"
ON CONFLICT DO NOTHING;

--> statement-breakpoint
INSERT INTO "scout_company_contacts" ("company_id", "email", "source", "scraped_at")
SELECT c.id, lower(trim(contact.email)), 'cache', cc.scraped_at
FROM "company_cache" cc
JOIN "scout_companies" c ON c.osm_id = cc.osm_id
CROSS JOIN LATERAL (
  SELECT jsonb_array_elements_text(cc.all_emails) AS email
  UNION
  SELECT cc.email WHERE cc.email IS NOT NULL
) AS contact
WHERE trim(contact.email) <> ''
ON CONFLICT DO NOTHING;

--> statement-breakpoint
UPDATE "scout_results" r
SET
  "company_id" = c.id,
  "shared" = EXISTS (
    SELECT 1 FROM "scout_company_contacts" ct WHERE ct.company_id = c.id
  )
FROM "scout_companies" c
WHERE r.osm_id = c.osm_id;

--> statement-breakpoint
INSERT INTO "scout_mission_companies" ("job_id", "company_id")
SELECT DISTINCT job_id, company_id
FROM "scout_results"
WHERE company_id IS NOT NULL
ON CONFLICT DO NOTHING;