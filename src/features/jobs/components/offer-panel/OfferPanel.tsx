"use client";

import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  SheetPanel,
  SheetPanelBody,
  SheetPanelFooter,
  SheetPanelHeader,
} from "@/components/ui/sheet-panel";
import { ContractTypeBadge } from "@/components/jobs/ContractTypeBadge";
import { OfferActions } from "@/features/jobs/components/offer-panel/OfferActions";
import {
  OfferDetailSkeleton,
  OfferDetailView,
} from "@/features/jobs/components/offer-panel/OfferDetailView";
import { useOfferPageHref } from "@/features/jobs/hooks/useOfferPageHref";
import { useSimilarOffers } from "@/features/jobs/hooks/useSimilarOffers";
import { SimilarOffers } from "@/features/jobs/components/offer-panel/SimilarOffers";
import { OfferCvAdvice } from "@/features/cv/components/OfferCvAdvice";
import { getOfferDeadline } from "@/features/jobs/utils/offerDeadline";
import { buildOfferMailtoLink } from "@/features/jobs/utils/shareOfferMail";
import { getForemOfferId, getJobExternalUrl, getJobPdfUrl } from "@/features/jobs/utils/jobLinks";
import type { Job } from "@/types/job";
import type { OfferDetails } from "@/types/offerDetails";

interface OfferPanelProps {
  job: Job | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  details: OfferDetails | null;
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
  applied: boolean;
  isAuthenticated: boolean;
  isApplicationsLoaded: boolean;
  onTrackApplication: (job: Job) => Promise<void> | void;
  onRequireAuth?: () => void;
  onOpenOffer?: (job: Job) => void;
}

/**
 * Offer panel shell: header that stays, scrollable body, sticky actions.
 *
 * The content lives in `OfferDetailView` so the public page renders exactly the
 * same text; this component only owns the surrounding chrome.
 */
export function OfferPanel({
  job,
  open,
  onOpenChange,
  details,
  status,
  error,
  applied,
  isAuthenticated,
  isApplicationsLoaded,
  onTrackApplication,
  onRequireAuth,
  onOpenOffer,
}: OfferPanelProps) {
  const foremId = job ? getForemOfferId(job) : null;
  const pageHref = useOfferPageHref(foremId);
  const { jobs: similar } = useSimilarOffers(foremId, open);
  const deadline = getOfferDeadline(details);

  if (!job) return null;

  const publicationLabel = job.publicationDate
    ? format(new Date(job.publicationDate), "dd MMM yyyy", { locale: fr })
    : "N/A";

  return (
    <TooltipProvider delayDuration={120}>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetPanel size="xl" aria-label={`Offre : ${job.title}`}>
          <SheetPanelHeader className="gap-1">
            <SheetTitle className="text-base leading-snug sm:text-lg">{job.title}</SheetTitle>
            <SheetDescription className="truncate text-xs sm:text-sm">
              {job.company || "Entreprise non précisée"} • {job.location}
            </SheetDescription>
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
              <ContractTypeBadge contractType={job.contractType} />
              {deadline ? (
                <Badge
                  variant={deadline.urgent ? "destructive" : "outline"}
                  title={`Date de fin de diffusion : ${deadline.date}`}
                >
                  {deadline.label}
                </Badge>
              ) : null}
              <Badge variant="outline" className="hidden sm:inline-flex">
                Publiée le {publicationLabel}
              </Badge>
              {pageHref ? (
                <Button asChild variant="ghost" size="sm" className="ml-auto h-8 px-2">
                  <a
                    href={pageHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Ouvrir l'offre dans un onglet"
                  >
                    <ExternalLink data-icon="inline-start" />
                    <span className="hidden sm:inline">Ouvrir dans un onglet</span>
                  </a>
                </Button>
              ) : null}
            </div>
          </SheetPanelHeader>

          <SheetPanelBody>
            {status === "loading" ? (
              <OfferDetailSkeleton />
            ) : status === "error" ? (
              <div className="flex flex-col gap-3">
                <OfferDetailView
                  job={job}
                  details={details ? { ...details, description: undefined } : null}
                />
                <p className="text-xs text-muted-foreground">
                  {error ?? "Le détail complet n'a pas pu être chargé."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <OfferDetailView job={job} details={details} />
                <OfferCvAdvice offerId={job.id} />
                <SimilarOffers jobs={similar} onSelect={onOpenOffer} />
              </div>
            )}
          </SheetPanelBody>

          <SheetPanelFooter>
            <OfferActions
              job={job}
              applied={applied}
              isAuthenticated={isAuthenticated}
              isApplicationsLoaded={isApplicationsLoaded}
              onTrackApplication={onTrackApplication}
              onRequireAuth={onRequireAuth}
              mailtoHref={buildOfferMailtoLink(job, publicationLabel)}
              pdfUrl={getJobPdfUrl(job)}
              externalHref={getJobExternalUrl(job)}
            />
          </SheetPanelFooter>
        </SheetPanel>
      </Sheet>
    </TooltipProvider>
  );
}
