CREATE TABLE "instance_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"name" text DEFAULT 'Forem-idable' NOT NULL,
	"locale" text DEFAULT 'fr-BE' NOT NULL,
	"timezone" text DEFAULT 'Europe/Brussels' NOT NULL,
	"vocabulary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"modules" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coach_groups" ADD COLUMN "program_id" bigint;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "programs_status_idx" ON "programs" USING btree ("status");--> statement-breakpoint
ALTER TABLE "coach_groups" ADD CONSTRAINT "coach_groups_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "instance_settings" ("id", "name", "vocabulary", "modules")
VALUES (1, 'Forem-idable', '{"participant":"Bénéficiaire","participantPlural":"Bénéficiaires","coach":"Coach","coachPlural":"Coachs","cohort":"Cohorte","cohortPlural":"Cohortes","program":"Programme"}'::jsonb, '{"jobs":true,"applications":true,"messages":true,"calendar":true,"ai":true}'::jsonb)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "programs" ("name", "description", "status")
VALUES ('Accompagnement', 'Programme par défaut', 'active');