import { cache } from "react";
import { JOB_FAMILIES, type JobConcept } from "@/lib/server/offers/taxonomy";
import { searchOffers } from "@/lib/server/offers/repository";
import type { Job } from "@/types/job";

export interface JobLandingPage {
  family: JobConcept;
  city: { slug: string; label: string } | null;
  total: number;
  jobs: Job[];
}

export function familyToSlug(family: JobConcept): string {
  return family.id;
}

export function familyFromSlug(slug: string): JobConcept | null {
  return JOB_FAMILIES.find((family) => family.id === slug) ?? null;
}

export function cityLabelFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function citySlugFromName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const listLandingFamilies = cache(async (): Promise<JobConcept[]> => JOB_FAMILIES);

/**
 * One SEO landing page: a family, optionally narrowed to a city. The data comes
 * from the same mirror/search as the app, so counts and duplicate grouping stay
 * coherent.
 */
export const getJobLandingPage = cache(
  async (familySlug: string, citySlug?: string): Promise<JobLandingPage | null> => {
    const family = familyFromSlug(familySlug);
    if (!family) return null;

    const city = citySlug
      ? { slug: citySlug, label: cityLabelFromSlug(citySlug) }
      : null;

    const result = await searchOffers({
      keywords: [family.triggers[0] ?? family.id],
      locations: city
        ? [{ name: city.label, type: "Communes" }]
        : undefined,
      sort: "relevance",
      limit: 24,
      offset: 0,
    });

    return { family, city, total: result.total, jobs: result.jobs };
  }
);
