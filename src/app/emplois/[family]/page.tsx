import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobLandingContent } from "@/features/seo/components/JobLandingContent";
import { buildJobLandingMetadata } from "@/lib/seo/landingMetadata";
import { getJobLandingPage } from "@/lib/seo/jobLandingPages";

export const revalidate = 3600;

type Params = Promise<{ family: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { family } = await params;
  const data = await getJobLandingPage(family);
  if (!data) return { title: "Métier introuvable" };

  return buildJobLandingMetadata(data, `/emplois/${family}`);
}

export default async function FamilyLandingPage({ params }: { params: Params }) {
  const { family } = await params;
  const data = await getJobLandingPage(family);
  if (!data) notFound();

  return <JobLandingContent data={data} />;
}
