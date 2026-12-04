// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import {
  deleteCvProfile,
  getCachedCvAdvice,
  getCvProfile,
  getCvQuota,
  saveCvAdvice,
  saveCvProfile,
} from "./repository";
import type { CvAdviceResult } from "@/lib/server/schema/cv";

const advice: CvAdviceResult = {
  matchLevel: "partial",
  summary: "Profil proche.",
  strengths: [{ label: "Java", evidence: "Projet Java dans le CV" }],
  gaps: [{ label: "Azure", advice: "Mentionner une expérience cloud" }],
  missingKeywords: ["Azure"],
  bulletRewrites: [{ before: "API Java", after: "API Java/Spring" }],
  advice: ["Mettre les projets récents en avant"],
};

describeWithDatabase("CV advice repository (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("stores one CV per user and counts usage", async () => {
    const user = await db.query<{ id: number }>(
      `INSERT INTO users (email, first_name, last_name, role)
       VALUES ('cv@forem.test','Cv','Test','user') RETURNING id`
    );
    const userId = Number(user.rows[0].id);

    const first = await saveCvProfile({
      userId,
      fileName: "cv.pdf",
      cvText: "Développeur Java avec cinq ans d'expérience.",
      pages: 2,
    });
    const second = await saveCvProfile({
      userId,
      fileName: "cv-2026.pdf",
      cvText: "Développeur Java et Spring.",
      pages: 1,
    });

    expect(second.id).toBe(first.id);
    expect((await getCvProfile(userId))?.fileName).toBe("cv-2026.pdf");
    expect((await getCvProfile(userId))?.pages).toBe(1);

    await saveCvAdvice({
      userId,
      offerId: "123",
      profileHash: second.contentHash,
      includeLetter: false,
      result: advice,
    });
    await db.query(`INSERT INTO cv_usage (user_id, offer_id) VALUES ($1, '123')`, [userId]);

    expect(
      await getCachedCvAdvice({
        userId,
        offerId: "123",
        profileHash: second.contentHash,
        includeLetter: false,
      })
    ).toMatchObject({ matchLevel: "partial" });

    const quota = await getCvQuota(userId);
    expect(quota.daily.used).toBe(1);
    expect(quota.monthly.used).toBe(1);

    await deleteCvProfile(userId);
    expect(await getCvProfile(userId)).toBeNull();
  });
});
