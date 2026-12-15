// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import {
  CvProfileLimitError,
  createCvProfile,
  deleteCvProfile,
  getCachedCvAdvice,
  getCvStatus,
  listCvProfiles,
  renameCvProfile,
  saveCvAdvice,
  setDefaultCvProfile,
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

async function user() {
  const result = await db.query<{ id: number }>(
    `INSERT INTO users (email, first_name, last_name, role)
     VALUES ('cv@forem.test','Cv','Test','user') RETURNING id`,
  );
  return Number(result.rows[0].id);
}

async function add(userId: number, index: number) {
  return createCvProfile({
    userId,
    label: `CV ${index}`,
    fileName: `cv-${index}.pdf`,
    cvText: `Développeur Java, expérience ${index}`,
    pages: 1,
  });
}

describeWithDatabase("multi-CV repository (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("keeps one default, deduplicates hashes and caps at five", async () => {
    const userId = await user();
    const first = await add(userId, 1);
    expect(first.profile.isDefault).toBe(true);

    const duplicate = await createCvProfile({
      userId,
      label: "Doublon",
      fileName: "same.pdf",
      cvText: "Développeur Java, expérience 1",
      pages: 1,
    });
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.profile.id).toBe(first.profile.id);
    expect(await listCvProfiles(userId)).toHaveLength(1);

    for (let index = 2; index <= 5; index += 1) await add(userId, index);
    await expect(add(userId, 6)).rejects.toBeInstanceOf(CvProfileLimitError);

    await setDefaultCvProfile(userId, (await listCvProfiles(userId)).at(-1)!.id);
    const profiles = await listCvProfiles(userId);
    expect(profiles.filter((profile) => profile.isDefault)).toHaveLength(1);

    await renameCvProfile(userId, profiles[0].id, "Renommé");
    expect((await listCvProfiles(userId)).some((profile) => profile.label === "Renommé")).toBe(
      true,
    );
  });

  it("deletes a CV, its advice and promotes a new default", async () => {
    const userId = await user();
    const first = await add(userId, 1);
    const second = await add(userId, 2);

    await saveCvAdvice({
      userId,
      offerId: "123",
      profileId: first.profile.id,
      profileHash: `${first.profile.contentHash}:v2`,
      includeLetter: false,
      result: advice,
    });

    await deleteCvProfile(userId, first.profile.id);

    expect(await listCvProfiles(userId)).toHaveLength(1);
    expect((await listCvProfiles(userId))[0].id).toBe(second.profile.id);
    expect((await listCvProfiles(userId))[0].isDefault).toBe(true);
    expect(
      await getCachedCvAdvice({
        userId,
        offerId: "123",
        profileHash: `${first.profile.contentHash}:v2`,
        includeLetter: false,
      }),
    ).toBeNull();

    const status = await getCvStatus(userId);
    expect(status.defaultProfileId).toBe(second.profile.id);
    expect(status.profiles).toHaveLength(1);
  });
});
