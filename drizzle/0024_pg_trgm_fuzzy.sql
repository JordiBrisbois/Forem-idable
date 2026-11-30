CREATE EXTENSION IF NOT EXISTS "pg_trgm";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "forem_offers_title_trgm_idx" ON "forem_offers" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "forem_offers_metier_trgm_idx" ON "forem_offers" USING gin ("metier" gin_trgm_ops);
