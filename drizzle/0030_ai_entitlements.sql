CREATE TABLE "ai_plan_limits" (
	"plan" text PRIMARY KEY NOT NULL,
	"daily_limit" integer NOT NULL,
	"monthly_limit" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cv_user_overrides" (
	"user_id" bigint PRIMARY KEY NOT NULL,
	"daily_limit" integer,
	"monthly_limit" integer,
	"reason" text DEFAULT '' NOT NULL,
	"expires_at" timestamp with time zone,
	"created_by_user_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ai_plan" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "coach_groups" ADD COLUMN "cv_daily_limit" integer;--> statement-breakpoint
ALTER TABLE "coach_groups" ADD COLUMN "cv_monthly_limit" integer;--> statement-breakpoint
ALTER TABLE "coach_groups" ADD COLUMN "cv_monthly_pool" integer;--> statement-breakpoint
ALTER TABLE "cv_usage" ADD COLUMN "model" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_usage" ADD COLUMN "input_tokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_usage" ADD COLUMN "output_tokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_usage" ADD COLUMN "cost_usd" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_user_overrides" ADD CONSTRAINT "cv_user_overrides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_user_overrides" ADD CONSTRAINT "cv_user_overrides_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "ai_plan_limits" ("plan", "daily_limit", "monthly_limit") VALUES
  ('standard', 3, 15),
  ('premium', 10, 60),
  ('coach', 15, 100),
  ('admin', 25, 200)
ON CONFLICT ("plan") DO NOTHING;
--> statement-breakpoint
UPDATE "users" SET "ai_plan" = 'admin' WHERE role = 'admin';
--> statement-breakpoint
UPDATE "users" SET "ai_plan" = 'coach' WHERE role = 'coach';