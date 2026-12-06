ALTER TABLE "cv_profiles" DROP CONSTRAINT "cv_profiles_user_id_unique";--> statement-breakpoint
ALTER TABLE "cv_advices" ADD COLUMN "profile_id" bigint;--> statement-breakpoint
ALTER TABLE "cv_profiles" ADD COLUMN "label" text DEFAULT 'Mon CV' NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_profiles" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cv_advices" ADD CONSTRAINT "cv_advices_profile_id_cv_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."cv_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cv_profiles_user_hash_unique" ON "cv_profiles" USING btree ("user_id","content_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "cv_profiles_user_default_unique" ON "cv_profiles" USING btree ("user_id") WHERE "cv_profiles"."is_default" = true;
--> statement-breakpoint
UPDATE "cv_profiles" SET "is_default" = true;
--> statement-breakpoint
UPDATE "cv_advices" a
SET "profile_id" = p.id
FROM "cv_profiles" p
WHERE a.user_id = p.user_id
  AND split_part(a.profile_hash, ':', 1) = p.content_hash;