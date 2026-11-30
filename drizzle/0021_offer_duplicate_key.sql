ALTER TABLE "forem_offers" ADD COLUMN "duplicate_key" text GENERATED ALWAYS AS (
      CASE
        WHEN array_length(
          regexp_split_to_array(
            trim(regexp_replace(title, '\s*\((H/F/X|h/f/x)\)\s*', '', 'g')),
            '\s+'
          ),
          1
        ) >= 2
        THEN md5(
          lower(trim(regexp_replace(title, '\s*\((H/F/X|h/f/x)\)\s*', '', 'g')))
          || '|' || lower(location_label)
          || '|' || lower(coalesce(metier, ''))
          || '|' || contract_type
        )
        ELSE offer_id
      END
    ) STORED;--> statement-breakpoint
CREATE INDEX "forem_offers_duplicate_key_idx" ON "forem_offers" USING btree ("duplicate_key");