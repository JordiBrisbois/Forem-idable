import "server-only";
import { analyzeCvForOffer, CvAiError, CV_ADVICE_PROMPT_VERSION } from "./ai";
import { cvAiConfig, isCvAiConfigured } from "./config";
import { extractCvFromPdf, CvValidationError } from "./pdf";
import {
  deleteAllCvProfiles,
  deleteCvProfile,
  getCachedCvAdvice,
  getCvProfileById,
  getCvQuota,
  getCvStatus,
  getDefaultCvProfile,
  recordCvUsage,
  saveCvAdvice,
  createCvProfile,
  type CvStatus,
} from "./repository";
import { getOfferDetail } from "@/lib/server/offers/detailService";
import { getOfferJob } from "@/lib/server/offers/repository";
import type { CvAdviceResult } from "@/lib/server/schema/cv";
import type { OfferDetails } from "@/types/offerDetails";
import type { Job } from "@/types/job";

export class CvQuotaError extends Error {
  constructor() {
    super("Quota d'analyses CV atteint.");
    this.name = "CvQuotaError";
  }
}

export class CvOfferNotFoundError extends Error {
  constructor() {
    super("Offre introuvable.");
    this.name = "CvOfferNotFoundError";
  }
}

export class CvProfileRequiredError extends Error {
  constructor() {
    super("Choisissez d'abord un CV.");
    this.name = "CvProfileRequiredError";
  }
}

export interface AdviceResponse {
  advice: CvAdviceResult;
  cached: boolean;
  profileId: number;
  quota: Awaited<ReturnType<typeof getCvQuota>>;
}

function offerText(job: Job, details: OfferDetails | null): string {
  const sections = (details?.sections ?? [])
    .map((section) => `${section.title}: ${section.content}`)
    .join("\n");
  return [
    `Titre: ${job.title}`,
    `Entreprise: ${job.company || "non précisée"}`,
    `Lieu: ${job.location}`,
    `Contrat: ${job.contractTypeRaw || job.contractType}`,
    job.description ? `Métier: ${job.description}` : "",
    details?.description ? `Description: ${details.description}` : "",
    sections,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 8_000);
}

export async function getAdviceStatus(userId: number): Promise<CvStatus> {
  return getCvStatus(userId);
}

export async function uploadCv(input: {
  userId: number;
  buffer: Uint8Array;
  fileName: string;
  label: string;
}): Promise<CvStatus> {
  const extracted = await extractCvFromPdf(input.buffer);
  await createCvProfile({
    userId: input.userId,
    label: input.label,
    fileName: input.fileName,
    cvText: extracted.text,
    pages: extracted.pages,
  });
  return getAdviceStatus(input.userId);
}

export async function removeCv(userId: number, profileId?: number): Promise<void> {
  if (profileId) {
    await deleteCvProfile(userId, profileId);
    return;
  }
  await deleteAllCvProfiles(userId);
}

export async function adviseOnOffer(input: {
  userId: number;
  offerId: string;
  profileId?: number;
  includeLetter: boolean;
}): Promise<AdviceResponse> {
  if (!isCvAiConfigured()) {
    throw new CvAiError("Le conseil CV n'est pas configuré.", "not_configured");
  }

  const profile = input.profileId
    ? await getCvProfileById(input.userId, input.profileId)
    : await getDefaultCvProfile(input.userId);
  if (!profile) throw new CvProfileRequiredError();

  // Bump this with prompt/style changes: old cached advice must not survive a
  // prompt correction, otherwise users keep seeing the previous tone.
  const cacheHash = `${profile.contentHash}:v${CV_ADVICE_PROMPT_VERSION}`;

  const cached = await getCachedCvAdvice({
    userId: input.userId,
    offerId: input.offerId,
    profileHash: cacheHash,
    includeLetter: input.includeLetter,
  });
  if (cached) {
    return {
      advice: cached,
      cached: true,
      profileId: profile.id,
      quota: await getCvQuota(input.userId),
    };
  }

  const quota = await getCvQuota(input.userId);
  if (quota.daily.remaining <= 0 || quota.monthly.remaining <= 0) {
    throw new CvQuotaError();
  }

  const [job, details] = await Promise.all([
    getOfferJob(input.offerId),
    getOfferDetail(input.offerId),
  ]);
  if (!job) throw new CvOfferNotFoundError();

  const outcome = await analyzeCvForOffer({
    cvText: profile.cvText.slice(0, cvAiConfig.maxCvChars),
    offerText: offerText(job, details),
    includeLetter: input.includeLetter,
  });
  const advice = outcome.advice;

  await saveCvAdvice({
    userId: input.userId,
    offerId: input.offerId,
    profileId: profile.id,
    profileHash: cacheHash,
    includeLetter: input.includeLetter,
    result: advice,
  });
  await recordCvUsage(input.userId, input.offerId, {
    model: cvAiConfig.model,
    inputTokens: outcome.inputTokens,
    outputTokens: outcome.outputTokens,
  });

  return {
    advice,
    cached: false,
    profileId: profile.id,
    quota: await getCvQuota(input.userId),
  };
}

export { CvAiError, CvValidationError };
export { CvProfileLimitError, CvProfileNotFoundError } from "./repository";
