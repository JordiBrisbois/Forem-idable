CREATE TABLE "offer_search_neighbors" (
	"term" text NOT NULL,
	"neighbor" text NOT NULL,
	"score" real NOT NULL,
	CONSTRAINT "offer_search_neighbors_term_neighbor_pk" PRIMARY KEY("term","neighbor")
);
--> statement-breakpoint
CREATE INDEX "offer_search_neighbors_term_idx" ON "offer_search_neighbors" USING btree ("term");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION rebuild_offer_search_neighbors()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  TRUNCATE TABLE offer_search_neighbors;

  INSERT INTO offer_search_neighbors (term, neighbor, score)
  WITH docs AS (
    SELECT offer_id, unnest(tsvector_to_array(role_vector)) AS term
    FROM forem_offers
    WHERE role_vector IS NOT NULL
  ),
  total AS (SELECT count(*)::float AS n FROM forem_offers),
  freqs AS (
    SELECT term, count(*)::float AS n
    FROM docs
    GROUP BY term
  ),
  pairs AS (
    SELECT a.term, b.term AS neighbor, count(*)::float AS co
    FROM docs a
    JOIN docs b ON a.offer_id = b.offer_id AND a.term <> b.term
    GROUP BY a.term, b.term
  ),
  scored AS (
    SELECT
      p.term,
      p.neighbor,
      ln((p.co * total.n) / (fa.n * fb.n)) AS score,
      p.co
    FROM pairs p
    JOIN freqs fa ON fa.term = p.term
    JOIN freqs fb ON fb.term = p.neighbor
    CROSS JOIN total
    WHERE p.co >= 3 AND fa.n >= 3 AND fb.n >= 3
  ),
  ranked AS (
    SELECT term, neighbor, score, co,
           row_number() OVER (PARTITION BY term ORDER BY score DESC, co DESC) AS rn
    FROM scored
    WHERE score > 0
  )
  SELECT term, neighbor, score
  FROM ranked
  WHERE rn <= 10;
END;
$$;

--> statement-breakpoint
SELECT rebuild_offer_search_neighbors();