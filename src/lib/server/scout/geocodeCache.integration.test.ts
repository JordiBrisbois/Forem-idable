// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import { getCachedGeocode, setCachedGeocode } from "./geocodeCache";

describeWithDatabase("Scout geocode cache (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("stores and reads a recent geocode", async () => {
    await setCachedGeocode("Namur", {
      displayName: "Namur, Belgique",
      lat: "50.46",
      lon: "4.86",
      provider: "nominatim",
    });

    await expect(getCachedGeocode("  namur ")).resolves.toMatchObject({
      displayName: "Namur, Belgique",
      lat: "50.46",
      provider: "nominatim",
    });
  });

  it("ignores an expired geocode", async () => {
    await setCachedGeocode("Liège", {
      displayName: "Liège, Belgique",
      lat: "50.63",
      lon: "5.57",
      provider: "photon",
    });
    await db.query(
      `UPDATE scout_geocode_cache SET fetched_at = NOW() - INTERVAL '31 days' WHERE query = 'liège'`,
    );

    await expect(getCachedGeocode("Liège")).resolves.toBeNull();
  });
});
