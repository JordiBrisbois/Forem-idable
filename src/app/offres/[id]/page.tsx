import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ContractTypeBadge } from "@/components/jobs/ContractTypeBadge";
import { OfferDetailView } from "@/features/jobs/components/offer-panel/OfferDetailView";
import { OfferActions } from "@/features/jobs/components/offer-panel/OfferActions";
import { SimilarOffers } from "@/features/jobs/components/offer-panel/SimilarOffers";
import { OfferCvAdvice } from "@/features/cv/components/OfferCvAdvice";
import { getOfferDeadline } from "@/features/jobs/utils/offerDeadline";
import { buildOfferMailtoLink } from "@/features/jobs/utils/shareOfferMail";
import { getJobExternalUrl, getJobPdfUrl } from "@/features/jobs/utils/jobLinks";
import { runtimeConfig } from "@/config/runtime";
import { getOfferDetail } from "@/lib/server/offers/detailService";
import { getOfferJob, getSimilarOffers } from "@/lib/server/offers/repository";
import { buildJobPostingJsonLd } from "@/lib/seo/jobPosting";
import { siteBaseUrl } from "@/lib/siteUrl";
import type { Job } from "@/types/job";
import type { OfferDetails } from "@/types/offerDetails";

export const dynamic = "force-dynamic";

function plainDescription(job: Job, details: OfferDetails | null): string {
  const raw = details?.description || job.description || "";
  return raw.replace(/\s+/g, " ").trim();
}

function excerpt(text: string, max = 155): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Only same-origin relative paths are accepted, so `from` cannot become a redirect. */
function safeFrom(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value.length <= 2000 ? value : null;
}

async function loadOffer(id: string) {
  const [job, details, similar] = await Promise.all([
    getOfferJob(id),
    getOfferDetail(id),
    getSimilarOffers(id, 3).catch(() => []),
  ]);
  return { job, details, similar };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { job, details } = await loadOffer(id).catch(() => ({ job: null, details: null }));

  if (!job) {
    return { title: `Offre introuvable — ${runtimeConfig.app.name}`, robots: { index: false } };
  }

  const description = excerpt(plainDescription(job, details));
  const canonical = `${siteBaseUrl()}/offres/${id}`;

  return {
    title: `${job.title} — ${job.company || "Belgique"} | ${runtimeConfig.app.name}`,
    description,
    alternates: { canonical },
    openGraph: {
      title: job.title,
      description,
      url: canonical,
      type: "article",
      siteName: runtimeConfig.app.name,
    },
    twitter: { card: "summary", title: job.title, description },
    robots: { index: true, follow: true },
  };
}

export default async function OfferPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const { from: rawFrom } = await searchParams;
  const from = safeFrom(rawFrom);
  const { job, details, similar } = await loadOffer(id);

  if (!job) notFound();

  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const description = plainDescription(job, details);
  const jsonLd = buildJobPostingJsonLd({
    job,
    details,
    url: `${siteBaseUrl()}/offres/${id}`,
    description: description || job.title,
  });
  const externalUrl = getJobExternalUrl(job);
  const deadline = getOfferDeadline(details);
  const publicationLabel = job.publicationDate
    ? new Date(job.publicationDate).toLocaleDateString("fr-BE")
    : null;

  return (
    <TooltipProvider delayDuration={120}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        <Button asChild variant="ghost" size="sm" className="w-fit">
          <Link href={from ?? "/"}>
            <ArrowLeft data-icon="inline-start" />
            {from ? "Revenir à la recherche" : "Voir d'autres offres"}
          </Link>
        </Button>

        <header className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {job.source === "forem" ? "Offre du Forem" : `Offre ${job.source}`}
          </p>
          <h1 className="mt-1 text-xl font-semibold leading-snug text-foreground sm:text-2xl">
            {job.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.company || "Entreprise non précisée"} • {job.location}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <ContractTypeBadge contractType={job.contractType} />
            {deadline ? (
              <Badge
                variant={deadline.urgent ? "destructive" : "outline"}
                title={`Date de fin de diffusion : ${deadline.date}`}
              >
                {deadline.label}
              </Badge>
            ) : null}
            {publicationLabel ? (
              <Badge variant="outline" className="hidden sm:inline-flex">
                Publiée le {publicationLabel}
              </Badge>
            ) : null}
          </div>
        </header>

        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
          <OfferDetailView job={job} details={details} />
        </div>

        <OfferCvAdvice offerId={job.id} />

        {similar.length > 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
            <SimilarOffers jobs={similar} />
          </div>
        ) : null}

        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
          <OfferActions
            primary="apply"
            job={job}
            mailtoHref={buildOfferMailtoLink(job, publicationLabel ?? "N/A")}
            pdfUrl={getJobPdfUrl(job)}
            externalHref={externalUrl}
          />
        </div>

        <p className="text-xs text-muted-foreground">
          Le détail de l&apos;offre est repris du Forem ; la candidature se fait sur son site
          officiel. Les données sont rafraîchies automatiquement.
        </p>

        <script
          type="application/ld+json"
          nonce={nonce}
          // Our own object, serialised: escaping `<` keeps it from closing the tag.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </div>
    </TooltipProvider>
  );
}
