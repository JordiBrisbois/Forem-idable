CREATE TABLE "cv_advices" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"offer_id" text NOT NULL,
	"profile_hash" text NOT NULL,
	"result" jsonb NOT NULL,
	"model" text NOT NULL,
	"include_letter" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cv_profiles" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"file_name" text NOT NULL,
	"content_hash" text NOT NULL,
	"cv_text" text NOT NULL,
	"page_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cv_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "cv_usage" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"offer_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cv_advices" ADD CONSTRAINT "cv_advices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_profiles" ADD CONSTRAINT "cv_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_usage" ADD CONSTRAINT "cv_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cv_advices_user_offer_hash_idx" ON "cv_advices" USING btree ("user_id","offer_id","profile_hash","include_letter");--> statement-breakpoint
CREATE INDEX "cv_advices_user_created_idx" ON "cv_advices" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "cv_profiles_hash_idx" ON "cv_profiles" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "cv_usage_user_created_idx" ON "cv_usage" USING btree ("user_id","created_at");