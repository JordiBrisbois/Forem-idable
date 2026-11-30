ALTER TABLE "forem_offers" ADD COLUMN "experience_required" text;--> statement-breakpoint
ALTER TABLE "forem_offers" ADD COLUMN "education_levels" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "forem_offers" ADD COLUMN "remote" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "forem_offers_experience_idx" ON "forem_offers" USING btree ("experience_required");--> statement-breakpoint
CREATE INDEX "forem_offers_remote_idx" ON "forem_offers" USING btree ("remote");
--> statement-breakpoint
UPDATE "forem_offers"
SET "experience_required" = nullif(lower(trim("payload" ->> 'experiencerequise')), '')
WHERE "experience_required" IS NULL;

--> statement-breakpoint
UPDATE "forem_offers"
SET "education_levels" = CASE
  WHEN jsonb_typeof("payload" -> 'niveauxetudes') = 'array' THEN ARRAY(
    SELECT lower(trim(value))
    FROM jsonb_array_elements_text("payload" -> 'niveauxetudes') AS value
    WHERE trim(value) <> ''
  )
  WHEN jsonb_typeof("payload" -> 'niveauxetudes') = 'string' THEN ARRAY[
    lower(trim("payload" ->> 'niveauxetudes'))
  ]
  ELSE '{}'::text[]
END
WHERE cardinality("education_levels") = 0;

--> statement-breakpoint
UPDATE "forem_offers"
SET "remote" = immutable_unaccent(lower("payload"::text)) ~
  '(teletravail|remote|hybride|home office|travail a distance)'
WHERE "remote" = false;