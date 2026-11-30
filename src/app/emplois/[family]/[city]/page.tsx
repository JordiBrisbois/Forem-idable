import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobLandingContent } from "@/features/seo/components/JobLandingContent";
import { buildJobLandingMetadata } from "@/lib/seo/landingMetadata";
import { getJobLandingPage } from "@/lib/seo/jobLandingPages";

export const revalidate = 3600;

type Params = Promise<{ family: string; city: string }>;

function validCitySlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { family, city } = await params;
  if (!validCitySlug(city)) return { title: "Ville introuvable" };

  const data = await getJobLandingPage(family, city);
  if (!data) return { title: "Métier introuvable" };

  return buildJobLandingMetadata(data, `/emplois/${family}/${city}`);
}

export default async function CityLandingPage({ params }: { params: Params }) {
  const { family, city } = await params;
  if (!validCitySlug(city)) notFound();

  const data = await getJobLandingPage(family, city);
  if (!data) notFound();

  return <JobLandingContent data={data} />;
}
