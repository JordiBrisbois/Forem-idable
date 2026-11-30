import type { Metadata } from "next";
import { runtimeConfig } from "@/config/runtime";
import { siteBaseUrl } from "@/lib/siteUrl";
import type { JobLandingPage } from "./jobLandingPages";

/** SEO metadata shared by the family and family/city landing pages. */
export function buildJobLandingMetadata(
  data: JobLandingPage,
  path: string
): Metadata {
  const place = data.city ? ` à ${data.city.label}` : " en Belgique";
  const title = `${data.family.label}${place} : ${data.total} offre${
    data.total > 1 ? "s" : ""
  } d'emploi | ${runtimeConfig.app.title}`;
  const description = `${data.total} offre${
    data.total > 1 ? "s" : ""
  } d'emploi « ${data.family.label.toLowerCase()} »${place}, issues du Forem et mises à jour automatiquement.`;

  return {
    title,
    description,
    alternates: { canonical: `${siteBaseUrl()}${path}` },
    // Thin pages stay crawlable but out of the index until they have substance.
    robots:
      data.total >= 5
        ? undefined
        : { index: false, follow: true },
    openGraph: { title, description, url: `${siteBaseUrl()}${path}` },
  };
}
