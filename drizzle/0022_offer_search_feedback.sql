CREATE TABLE "offer_search_feedback" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"offer_id" text NOT NULL,
	"verdict" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "offer_search_feedback" ADD CONSTRAINT "offer_search_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_search_feedback" ADD CONSTRAINT "offer_search_feedback_offer_id_forem_offers_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."forem_offers"("offer_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "offer_search_feedback_user_offer_idx" ON "offer_search_feedback" USING btree ("user_id","offer_id");--> statement-breakpoint
CREATE INDEX "offer_search_feedback_offer_idx" ON "offer_search_feedback" USING btree ("offer_id");