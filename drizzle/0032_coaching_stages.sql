CREATE TABLE "journey_stages" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"category" text DEFAULT 'active' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "journey_stages" ("key", "label", "position", "category", "is_active") VALUES
  ('internship_search', 'Recherche stage', 1, 'intake', true),
  ('internship_ongoing', 'En stage', 2, 'active', true),
  ('job_search', 'Recherche emploi', 3, 'active', true),
  ('employed', 'En emploi', 4, 'placement', true),
  ('exited', 'Sortie', 5, 'exited', true)
ON CONFLICT ("key") DO NOTHING;