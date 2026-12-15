// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { normalizeOffer, type NormalizedOffer } from "./offers/normalize";
import {
  countOffers,
  countOffersByContractType,
  getLocationCentroid,
  getOfferFacets,
  deleteOffersSyncedBefore,
  getOfferJob,
  getOfferPayload,
  getDuplicateOffers,
  getSimilarOffers,
  getSyncState,
  markSyncFailed,
  markSyncStarted,
  markSyncSucceeded,
  rebuildOfferSearchNeighbors,
  searchOffers,
  upsertOffers,
} from "./offers/repository";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import { recordOfferFeedback } from "./offers/feedback";

function offer(overrides: {
  id: string;
  title?: string;
  company?: string;
  contractType?: string;
  localities?: string[];
  postalCodes?: string[];
  region?: string;
  metier?: string;
  publication?: string;
  sectors?: string[];
}): NormalizedOffer {
  return normalizeOffer({
    numerooffreforem: overrides.id,
    titreoffre: overrides.title ?? `Offre ${overrides.id}`,
    nomemployeur: overrides.company ?? null,
    lieuxtravaillocalite: overrides.localities ?? [],
    lieuxtravailcodepostal: overrides.postalCodes ?? [],
    lieuxtravailregion: overrides.region ?? null,
    typecontrat: overrides.contractType ?? "Durée indéterminée",
    secteurs: overrides.sectors ?? [],
    datedebutdiffusion: overrides.publication ?? "2026-10-01T09:00:00+00:00",
    url: `https://www.leforem.be/recherche-offres/offre-detail/${overrides.id}`,
    metier: overrides.metier ?? null,
  });
}

const syncedAt = new Date("2026-11-01T00:00:00Z");

describeWithDatabase("offers mirror (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("indexes offers and reads them back from the database", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Développeur React",
          localities: ["Namur"],
          postalCodes: ["5000"],
        }),
        offer({ id: "2", title: "Data analyst", localities: ["Liège"], postalCodes: ["4000"] }),
      ],
      syncedAt,
    );

    expect(await countOffers()).toBe(2);

    const result = await searchOffers({ limit: 10, offset: 0 });
    expect(result.total).toBe(2);
    // Same publication date for both, so the tie-break is offer id descending.
    expect([...result.jobs.map((job) => job.id)].sort()).toEqual(["1", "2"]);
  });

  it("updates in place on re-sync instead of duplicating", async () => {
    await upsertOffers([offer({ id: "1", title: "Ancien titre" })], syncedAt);
    await upsertOffers([offer({ id: "1", title: "Nouveau titre" })], syncedAt);

    const result = await searchOffers({ limit: 10, offset: 0 });

    expect(result.total).toBe(1);
    expect(result.jobs[0].title).toBe("Nouveau titre");
  });

  it("filters on keywords, contract type and place", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Développeur React",
          contractType: "Durée indéterminée",
          localities: ["Namur"],
          postalCodes: ["5000"],
        }),
        offer({
          id: "2",
          title: "Développeur Java",
          contractType: "Durée déterminée",
          localities: ["Liège"],
          postalCodes: ["4000"],
        }),
        offer({
          id: "3",
          title: "Boulanger",
          contractType: "Durée indéterminée",
          localities: ["Namur"],
          postalCodes: ["5000"],
        }),
      ],
      syncedAt,
    );

    const byKeyword = await searchOffers({ keywords: ["développeur"], limit: 10, offset: 0 });
    expect(byKeyword.jobs.map((job) => job.id).sort()).toEqual(["1", "2"]);

    // Accent-insensitive, like the ODS `search()` this replaces.
    const unaccented = await searchOffers({ keywords: ["developpeur"], limit: 10, offset: 0 });
    expect(unaccented.jobs.map((job) => job.id).sort()).toEqual(["1", "2"]);

    // A multi-word phrase requires every token to match.
    const phrase = await searchOffers({ keywords: ["developpeur react"], limit: 10, offset: 0 });
    expect(phrase.jobs.map((job) => job.id)).toEqual(["1"]);

    const byContract = await searchOffers({ contractTypes: ["CDD"], limit: 10, offset: 0 });
    expect(byContract.jobs.map((job) => job.id)).toEqual(["2"]);

    const byPostal = await searchOffers({
      locations: [{ name: "5000 Namur", type: "Localités", postalCode: "5000" }],
      limit: 10,
      offset: 0,
    });
    expect(byPostal.jobs.map((job) => job.id).sort()).toEqual(["1", "3"]);

    const byRegion = await searchOffers({
      locations: [{ name: "Province de Liège", type: "Provinces" }],
      limit: 10,
      offset: 0,
    });
    expect(byRegion.jobs.map((job) => job.id)).toEqual(["2"]);
  });

  it("widens a family keyword while keeping AND semantics", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Développeur React",
          metier: "Informatique",
          localities: ["Namur"],
        }),
        offer({ id: "2", title: "Technicien réseau", metier: "Réseaux" }),
        offer({ id: "3", title: "Data analyst", metier: "Data" }),
        offer({ id: "4", title: "Infirmier", metier: "Santé" }),
        offer({ id: "5", title: "Commercial", metier: "Vente" }),
      ],
      syncedAt,
    );

    const informatique = await searchOffers({ keywords: ["informatique"], limit: 10, offset: 0 });
    expect(informatique.jobs.map((job) => job.id).sort()).toEqual(["1", "2", "3"]);

    const data = await searchOffers({ keywords: ["data"], limit: 10, offset: 0 });
    expect(data.jobs.map((job) => job.id)).toEqual(["3"]);

    const and = await searchOffers({
      keywords: ["informatique", "namur"],
      booleanMode: "AND",
      limit: 10,
      offset: 0,
    });
    expect(and.jobs.map((job) => job.id)).toEqual(["1"]);
  });

  it("uses learned neighbours for a trade outside the curated lexicon", async () => {
    await upsertOffers(
      [offer({ id: "1", title: "Maçon" }), offer({ id: "2", title: "Infirmier" })],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `INSERT INTO offer_search_neighbors (term, neighbor, score)
       VALUES ('btp', 'macon', 5), ('btp', 'maconnerie', 4)`,
    );

    const result = await searchOffers({ keywords: ["btp"], limit: 10, offset: 0 });
    expect(result.jobs.map((job) => job.id)).toEqual(["1"]);
  });

  it("rebuilds neighbours from the offer titles", async () => {
    await upsertOffers(
      [
        offer({ id: "1", title: "Maçon briqueteur" }),
        offer({ id: "2", title: "Maçon briqueteur" }),
        offer({ id: "3", title: "Maçon briqueteur" }),
        offer({ id: "4", title: "Chauffeur" }),
      ],
      syncedAt,
    );
    await rebuildOfferSearchNeighbors();

    const db = (await import("@/lib/server/db")).db;
    const rows = await db.query<{ neighbor: string }>(
      `SELECT neighbor FROM offer_search_neighbors WHERE term = 'macon' ORDER BY score DESC`,
    );
    expect(rows.rows.map((row) => row.neighbor)).toContain("briqueteur");
  });

  it("keeps one canonical row per duplicate group", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Développeur React (H/F/X)",
          metier: "Informatique",
          localities: ["Namur"],
        }),
        offer({
          id: "2",
          title: "Développeur React (H/F/X)",
          metier: "Informatique",
          localities: ["Namur"],
        }),
        offer({ id: "3", title: "Chauffeur", metier: "Transport", localities: ["Namur"] }),
      ],
      syncedAt,
    );

    const result = await searchOffers({ limit: 10, offset: 0 });

    expect(result.total).toBe(2);
    expect(result.jobs.map((job) => job.id).sort()).toEqual(["2", "3"]);
    const grouped = result.jobs.find((job) => job.id === "2");
    expect(grouped?.duplicateCount).toBe(2);

    const duplicates = await getDuplicateOffers(grouped?.duplicateKey ?? "");
    expect(duplicates.map((job) => job.id).sort()).toEqual(["1", "2"]);
  });

  it("upserts one relevance verdict per user and offer", async () => {
    const db = (await import("@/lib/server/db")).db;
    const user = await db.query<{ id: number }>(
      `INSERT INTO users (email, first_name, last_name, role) VALUES ('feedback@forem.test','Feed','Back','user') RETURNING id`,
    );
    const userId = Number(user.rows[0]?.id);

    await upsertOffers([offer({ id: "1", title: "Développeur React" })], syncedAt);

    await recordOfferFeedback({ userId, offerId: "1", verdict: "relevant" });
    await recordOfferFeedback({ userId, offerId: "1", verdict: "irrelevant" });

    const rows = await db.query<{ verdict: string; count: string }>(
      `SELECT verdict, count(*)::text AS count FROM offer_search_feedback WHERE user_id = $1 AND offer_id = '1' GROUP BY verdict`,
      [userId],
    );

    expect(rows.rows).toEqual([{ verdict: "irrelevant", count: "1" }]);
  });

  it("falls back to trigram matching for a typo", async () => {
    await upsertOffers([offer({ id: "1", title: "Développeur React" })], syncedAt);

    const exact = await searchOffers({ keywords: ["devloppeur"], limit: 10, offset: 0 });
    expect(exact.total).toBe(0);

    const fuzzy = await searchOffers({
      keywords: ["devloppeur"],
      fuzzy: true,
      limit: 10,
      offset: 0,
    });
    expect(fuzzy.jobs.map((job) => job.id)).toEqual(["1"]);
  });

  it("filters on remote, experience and education", async () => {
    const remote = normalizeOffer({
      numerooffreforem: "1",
      titreoffre: "Développeur React",
      typecontrat: "Durée indéterminée",
      experiencerequise: "2 ans",
      niveauxetudes: ["Bachelier"],
      description: "Poste en télétravail hybride",
    } as never);
    const office = normalizeOffer({
      numerooffreforem: "2",
      titreoffre: "Comptable",
      typecontrat: "Durée indéterminée",
      description: "Poste au bureau",
    });

    await upsertOffers([remote, office], syncedAt);

    expect(
      (await searchOffers({ remote: true, limit: 10, offset: 0 })).jobs.map((job) => job.id),
    ).toEqual(["1"]);
    expect(
      (await searchOffers({ experience: ["2 ans"], limit: 10, offset: 0 })).jobs.map(
        (job) => job.id,
      ),
    ).toEqual(["1"]);
    expect(
      (await searchOffers({ education: ["bachelier"], limit: 10, offset: 0 })).jobs.map(
        (job) => job.id,
      ),
    ).toEqual(["1"]);
  });

  it("combines keyword mode AND and OR", async () => {
    await upsertOffers(
      [
        offer({ id: "1", title: "Développeur React", metier: "Informatique" }),
        offer({ id: "2", title: "Développeur Java", metier: "Informatique" }),
        offer({ id: "3", title: "React designer", metier: "Design" }),
      ],
      syncedAt,
    );

    const or = await searchOffers({
      keywords: ["react", "java"],
      booleanMode: "OR",
      limit: 10,
      offset: 0,
    });
    expect(or.jobs.map((job) => job.id).sort()).toEqual(["1", "2", "3"]);

    const and = await searchOffers({
      keywords: ["react", "java"],
      booleanMode: "AND",
      limit: 10,
      offset: 0,
    });
    expect(and.jobs).toHaveLength(0);
  });

  it("paginates without losing the total", async () => {
    await upsertOffers(
      Array.from({ length: 5 }, (_, index) =>
        offer({ id: String(index + 1), publication: `2026-10-0${index + 1}T09:00:00+00:00` }),
      ),
      syncedAt,
    );

    const page = await searchOffers({ limit: 2, offset: 2 });

    expect(page.total).toBe(5);
    expect(page.jobs).toHaveLength(2);
    // Newest first: offset 2 lands on the third and fourth most recent.
    expect(page.jobs.map((job) => job.id)).toEqual(["3", "2"]);
  });

  it("orders undated offers last", async () => {
    await upsertOffers(
      [
        offer({ id: "dated", publication: "2026-10-01T09:00:00+00:00" }),
        offer({ id: "undated", publication: "" }),
      ],
      syncedAt,
    );

    const result = await searchOffers({ limit: 10, offset: 0 });

    expect(result.jobs.map((job) => job.id)).toEqual(["dated", "undated"]);
  });

  it("exposes the raw payload for the detail view and shared messages", async () => {
    await upsertOffers(
      [offer({ id: "1", title: "Développeur React", metier: "Informatique" })],
      syncedAt,
    );

    const payload = await getOfferPayload("1");
    expect(payload?.titreoffre).toBe("Développeur React");

    const job = await getOfferJob("1");
    expect(job?.title).toBe("Développeur React");
    expect(await getOfferPayload("inconnu")).toBeNull();
    expect(await getOfferJob("inconnu")).toBeNull();
  });

  it("counts contract types and hides AUTRE", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée" }),
        offer({ id: "2", contractType: "Durée indéterminée" }),
        offer({ id: "3", contractType: "Stage" }),
        offer({ id: "4", contractType: "Type inconnu" }),
      ],
      syncedAt,
    );

    const counts = await countOffersByContractType();

    expect(counts).toEqual([
      { type: "CDI", count: 2 },
      { type: "STAGE", count: 1 },
    ]);
  });

  it("prunes only rows older than the sync cutoff", async () => {
    await upsertOffers([offer({ id: "old" })], new Date("2026-10-01T00:00:00Z"));
    await upsertOffers([offer({ id: "new" })], new Date("2026-11-02T00:00:00Z"));

    const removed = await deleteOffersSyncedBefore(new Date("2026-11-01T00:00:00Z"));

    expect(removed).toBe(1);
    expect(await countOffers()).toBe(1);
  });

  it("tracks the sync state so a failure is visible", async () => {
    await markSyncStarted(syncedAt);
    expect(await getSyncState()).toMatchObject({ status: "running", recordsSynced: 0 });

    await markSyncSucceeded(syncedAt, 42);
    expect(await getSyncState()).toMatchObject({ status: "success", recordsSynced: 42 });

    await markSyncFailed(syncedAt, "ODWB rate limit reached");
    expect(await getSyncState()).toMatchObject({
      status: "failed",
      errorMessage: "ODWB rate limit reached",
    });
  });
});

describeWithDatabase("offers search refinements (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("filters on regime, sector and language", async () => {
    await upsertOffers(
      [
        offer({ id: "1", title: "Développeur", localities: ["Namur"] }),
        offer({ id: "2", title: "Vendeur", localities: ["Liège"] }),
      ],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `UPDATE forem_offers SET regime = 'Temps plein', sectors = ARRAY['informatique'], languages = ARRAY['francais'] WHERE offer_id = '1'`,
    );
    await db.query(
      `UPDATE forem_offers SET regime = 'Temps partiel', sectors = ARRAY['commerce'], languages = ARRAY['neerlandais'] WHERE offer_id = '2'`,
    );

    expect(
      (await searchOffers({ regimes: ["Temps plein"], limit: 10, offset: 0 })).jobs.map(
        (job) => job.id,
      ),
    ).toEqual(["1"]);
    expect(
      (await searchOffers({ sectors: ["commerce"], limit: 10, offset: 0 })).jobs.map(
        (job) => job.id,
      ),
    ).toEqual(["2"]);
    expect(
      (await searchOffers({ languages: ["francais"], limit: 10, offset: 0 })).jobs.map(
        (job) => job.id,
      ),
    ).toEqual(["1"]);
  });

  it("puts internships first for an internship goal, without hiding jobs", async () => {
    await upsertOffers(
      [
        offer({
          id: "job",
          contractType: "Durée indéterminée",
          publication: "2026-10-02T09:00:00+00:00",
        }),
        offer({ id: "stage", contractType: "Stage", publication: "2026-10-01T09:00:00+00:00" }),
      ],
      syncedAt,
    );

    const result = await searchOffers({ goal: "internship", limit: 10, offset: 0 });

    expect(result.jobs.map((job) => job.id)).toEqual(["stage", "job"]);
  });

  it("exposes regime, sector and language facets with counts", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée" }),
        offer({ id: "2", contractType: "Stage" }),
      ],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `UPDATE forem_offers SET regime = 'Temps plein', sectors = ARRAY['informatique'], languages = ARRAY['francais']`,
    );

    const facets = await getOfferFacets();

    expect(facets.regimes).toEqual([{ value: "Temps plein", count: 2 }]);
    expect(facets.sectors).toEqual([{ value: "informatique", count: 2 }]);
    expect(facets.languages).toEqual([{ value: "francais", count: 2 }]);
  });
});

describeWithDatabase("location centroid (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("averages the offers of a postal code", async () => {
    await upsertOffers(
      [
        offer({ id: "1", title: "Namur 1", localities: ["Namur"], postalCodes: ["5000"] }),
        offer({ id: "2", title: "Namur 2", localities: ["Namur"], postalCodes: ["5000"] }),
        offer({ id: "3", title: "Liège", localities: ["Liège"], postalCodes: ["4000"] }),
      ],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `UPDATE forem_offers SET latitude = 50.46, longitude = 4.86 WHERE offer_id = '1'`,
    );
    await db.query(
      `UPDATE forem_offers SET latitude = 50.48, longitude = 4.88 WHERE offer_id = '2'`,
    );
    await db.query(
      `UPDATE forem_offers SET latitude = 50.63, longitude = 5.57 WHERE offer_id = '3'`,
    );

    const centroid = await getLocationCentroid({ postalCode: "5000" });

    expect(centroid?.offers).toBe(2);
    expect(centroid?.lat).toBeCloseTo(50.47, 2);
    expect(centroid?.lon).toBeCloseTo(4.87, 2);
  });

  it("finds a place by name and ignores offers without coordinates", async () => {
    await upsertOffers(
      [
        offer({ id: "1", title: "Namur", localities: ["Namur"], postalCodes: ["5000"] }),
        offer({ id: "2", title: "Namur sans geo", localities: ["Namur"], postalCodes: ["5001"] }),
      ],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `UPDATE forem_offers SET latitude = 50.46, longitude = 4.86 WHERE offer_id = '1'`,
    );

    const centroid = await getLocationCentroid({ name: "Namur" });

    expect(centroid).toMatchObject({ offers: 1 });
    expect(centroid?.lat).toBeCloseTo(50.46, 2);
  });

  it("returns null when no offer matches", async () => {
    await upsertOffers(
      [offer({ id: "1", localities: ["Namur"], postalCodes: ["5000"] })],
      syncedAt,
    );

    expect(await getLocationCentroid({ postalCode: "9999" })).toBeNull();
  });
});

describeWithDatabase("similar offers (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("suggests the same job family and drops unrelated offers", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Peintre carrossier (H/F/X)",
          metier: "Carrosserie",
          sectors: ["construction"],
          region: "Belgique, Province de Namur, RÉGION WALLONNE",
        }),
        offer({
          id: "2",
          title: "Peintre industriel (H/F/X)",
          metier: "Peinture industrielle",
          sectors: ["construction"],
          region: "Belgique, Province de Namur, RÉGION WALLONNE",
          publication: "2026-10-02T09:00:00+00:00",
        }),
        offer({
          id: "3",
          title: "Comptable (H/F/X)",
          metier: "Comptabilité",
          sectors: ["gestion"],
          region: "Belgique, Province de Namur, RÉGION WALLONNE",
          publication: "2026-10-03T09:00:00+00:00",
        }),
        offer({
          id: "4",
          title: "Peintre en bâtiment (H/F/X)",
          metier: "Peinture",
          sectors: ["construction"],
          region: "Belgique, Province de Liège, RÉGION WALLONNE",
          publication: "2026-10-04T09:00:00+00:00",
        }),
      ],
      new Date("2026-10-05T10:00:00Z"),
    );

    const similar = await getSimilarOffers("1", 3);
    const ids = similar.map((job) => job.id);

    expect(ids).not.toContain("1");
    expect(ids).not.toContain("3");
    expect(ids).toEqual(expect.arrayContaining(["2", "4"]));
  });

  it("returns nothing rather than unrelated offers", async () => {
    await upsertOffers(
      [
        offer({
          id: "1",
          title: "Cuisinier (H/F/X)",
          metier: "Personnel de cuisine",
          region: "Belgique, Province de Namur, RÉGION WALLONNE",
        }),
        offer({
          id: "2",
          title: "Développeur web (H/F/X)",
          metier: "Développement informatique",
          region: "Belgique, Province de Namur, RÉGION WALLONNE",
        }),
      ],
      new Date("2026-10-05T10:00:00Z"),
    );

    await expect(getSimilarOffers("1", 3)).resolves.toEqual([]);
  });

  it("returns nothing for an unknown offer", async () => {
    await expect(getSimilarOffers("999", 3)).resolves.toEqual([]);
  });
});
