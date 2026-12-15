import { beforeEach, expect, it } from "vitest";
import { normalizeOffer, type NormalizedOffer } from "./offers/normalize";
import { upsertOffers } from "./offers/repository";
import {
  backfillHistory,
  computeTodaySnapshot,
  getAdminQualityStats,
  getHistory,
  getLatestSnapshot,
  getOfferStatsCached,
  refreshOfferStats,
} from "./stats/repository";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";

function offer(overrides: {
  id: string;
  contractType?: string;
  company?: string;
  localities?: string[];
  postalCodes?: string[];
  region?: string;
  publication?: string;
  dateFin?: string;
  regime?: string;
  sectors?: string[];
  languages?: string[];
}): NormalizedOffer {
  return normalizeOffer({
    numerooffreforem: overrides.id,
    titreoffre: `Offre ${overrides.id}`,
    nomemployeur: overrides.company ?? "ACME",
    lieuxtravaillocalite: overrides.localities ?? ["Namur"],
    lieuxtravailcodepostal: overrides.postalCodes ?? ["5000"],
    lieuxtravailregion: overrides.region ?? "Belgique, Province de Namur, RÉGION WALLONNE",
    typecontrat: overrides.contractType ?? "Durée indéterminée",
    datedebutdiffusion: overrides.publication ?? "2026-11-27T09:00:00+00:00",
    datefindiffusion: overrides.dateFin ?? "2099-12-31",
    regimetravail: overrides.regime ?? "Temps plein",
    secteurs: overrides.sectors ?? ["informatique"],
    langues: overrides.languages ?? ["francais"],
    url: `https://www.leforem.be/recherche-offres/offre-detail/${overrides.id}`,
  });
}

const syncedAt = new Date("2026-11-27T10:00:00Z");
const now = new Date("2026-11-27T12:00:00Z");

describeWithDatabase("offer statistics (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("computes a snapshot from the mirror", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée", company: "ACME" }),
        offer({
          id: "2",
          contractType: "Durée déterminée",
          company: "ACME",
          region: "Belgique, Province de Liège, RÉGION WALLONNE",
        }),
        offer({
          id: "3",
          contractType: "Stage",
          company: "Beta",
          region: "Belgique, RÉGION DE BRUXELLES-CAPITALE",
        }),
      ],
      syncedAt,
    );

    const snapshot = await computeTodaySnapshot(now);

    expect(snapshot.totalOffers).toBe(3);
    expect(snapshot.byContract).toMatchObject({ CDI: 1, CDD: 1, STAGE: 1 });
    expect(snapshot.byRegion).toMatchObject({ Wallonie: 2, "Bruxelles-Capitale": 1 });
    expect(snapshot.topEmployers).toEqual(expect.arrayContaining([{ name: "ACME", count: 2 }]));
    expect(snapshot.bySector).toMatchObject({ informatique: 3 });
    expect(snapshot.byLanguage).toMatchObject({ francais: 3 });
  });

  it("keeps region labels out of the communes ranking", async () => {
    await upsertOffers(
      [offer({ id: "1", localities: ["Namur"] }), offer({ id: "2", localities: [] })],
      syncedAt,
    );

    const db = (await import("@/lib/server/db")).db;
    await db.query(
      `UPDATE forem_offers SET location_label = 'Wallonie', localities = '{}' WHERE offer_id = '2'`,
    );

    const snapshot = await computeTodaySnapshot(now);

    expect(snapshot.byCommune).toMatchObject({ Namur: 1 });
    expect(Object.keys(snapshot.byCommune)).not.toContain("Wallonie");
  });

  it("stores the snapshot and reads it back", async () => {
    await upsertOffers([offer({ id: "1" })], syncedAt);

    await refreshOfferStats(now);

    const snapshot = await getLatestSnapshot();
    expect(snapshot?.day).toBe("2026-11-27");
    expect(snapshot?.totalOffers).toBe(1);

    // Recomputing the same day replaces the row instead of duplicating it.
    await refreshOfferStats(now);
    const history = await getHistory(90);
    const today = history.filter((point) => point.day === "2026-11-27");
    expect(today).toHaveLength(1);
  });

  it("backfills past days without inventing historical totals", async () => {
    await upsertOffers([offer({ id: "1", publication: "2026-11-20T09:00:00+00:00" })], syncedAt);

    await backfillHistory(10, now);

    const history = await getHistory(90);
    const day = history.find((point) => point.day === "2026-11-20");
    expect(day?.publishedOffers).toBe(1);
    expect(day?.totalOffers).toBeNull();
  });

  it("reports data-quality counters for the admin page", async () => {
    await upsertOffers(
      [offer({ id: "1", company: "ACME" }), offer({ id: "2", company: "" })],
      syncedAt,
    );

    const quality = await getAdminQualityStats();

    expect(quality.totalOffers).toBe(2);
    expect(quality.missingCompany).toBeGreaterThanOrEqual(1);
    expect(quality.lastSyncStatus).toBeDefined();
  });
});

describeWithDatabase("statistics filters (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("restricts every aggregate to the selected contracts and region", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée" }),
        offer({
          id: "2",
          contractType: "Durée déterminée",
          region: "Belgique, Province de Liège, RÉGION WALLONNE",
        }),
        offer({ id: "3", contractType: "Stage", region: "Belgique, RÉGION DE BRUXELLES-CAPITALE" }),
      ],
      syncedAt,
    );

    const onlyCdi = await computeTodaySnapshot(now, {
      contracts: ["CDI"],
      excludeContracts: false,
      region: null,
    });
    expect(onlyCdi.totalOffers).toBe(1);
    expect(Object.keys(onlyCdi.byContract)).toEqual(["CDI"]);

    const withoutCdi = await computeTodaySnapshot(now, {
      contracts: ["CDI"],
      excludeContracts: true,
      region: null,
    });
    expect(withoutCdi.totalOffers).toBe(2);

    const wallonia = await computeTodaySnapshot(now, {
      contracts: [],
      excludeContracts: false,
      region: "Wallonie",
    });
    expect(wallonia.totalOffers).toBe(2);
    expect(wallonia.byRegion).toEqual({ Wallonie: 2 });
  });

  it("never overwrites the daily snapshot with a filtered computation", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée" }),
        offer({ id: "2", contractType: "Durée déterminée" }),
      ],
      syncedAt,
    );

    await computeTodaySnapshot(now);
    const filtered = await computeTodaySnapshot(now, {
      contracts: ["CDI"],
      excludeContracts: false,
      region: null,
    });

    expect(filtered.totalOffers).toBe(1);
    const stored = await getLatestSnapshot();
    expect(stored?.totalOffers).toBe(2);
    expect(Object.keys(stored?.byContract ?? {}).sort()).toEqual(["CDD", "CDI"]);
  });

  it("caches each filter combination separately", async () => {
    await upsertOffers(
      [
        offer({ id: "1", contractType: "Durée indéterminée" }),
        offer({ id: "2", contractType: "Stage" }),
      ],
      syncedAt,
    );

    const all = await getOfferStatsCached();
    const stages = await getOfferStatsCached({
      contracts: ["STAGE"],
      excludeContracts: false,
      region: null,
    });

    expect(all.snapshot?.totalOffers).toBe(2);
    expect(stages.snapshot?.totalOffers).toBe(1);
  });
});
