ALTER TABLE "users" ADD COLUMN "name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "image" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "two_factor_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
UPDATE "users"
SET "name" = COALESCE(NULLIF(BTRIM(CONCAT_WS(' ', "first_name", "last_name")), ''), SPLIT_PART("email", '@', 1))
WHERE "name" = '';

--> statement-breakpoint
INSERT INTO "auth_accounts" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
SELECT gen_random_uuid()::text, "users"."id"::text, 'credential', "users"."id", "users"."password_hash", now(), now()
FROM "users"
WHERE "users"."password_hash" <> '';

--> statement-breakpoint
DELETE FROM "sessions";