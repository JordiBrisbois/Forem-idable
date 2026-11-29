-- Custom SQL migration file, put your code below! --
-- The text converter now keeps bullets attached to their item text. Cached
-- descriptions still contain the old bullet-only lines; drop them so they are
-- fetched again on demand.
DELETE FROM "forem_offer_details";