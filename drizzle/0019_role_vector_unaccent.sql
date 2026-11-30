CREATE EXTENSION IF NOT EXISTS "unaccent";--> statement-breakpoint
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  SELECT public.unaccent('public.unaccent', $1)
$$;--> statement-breakpoint
ALTER TABLE "forem_offers" drop column "role_vector";--> statement-breakpoint
ALTER TABLE "forem_offers" ADD COLUMN "role_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('french', immutable_unaccent(coalesce("title", '') || ' ' || coalesce("metier", '')))) STORED;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "forem_offers_role_vector_idx" ON "forem_offers" USING gin ("role_vector");