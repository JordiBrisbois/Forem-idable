"use client";

import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Job } from "@/types/job";
import { ExternalLink, FileText, MessagesSquare, Send } from "lucide-react";
import { getJobExternalUrl, getJobPdfUrl } from "@/features/jobs/utils/jobLinks";
import { OfferFeedback } from "./OfferFeedback";

interface JobActionsProps {
  job: Job;
  layout: "table" | "mobile";
  isSelected: boolean;
  isAuthenticated: boolean;
  isApplicationsLoaded: boolean;
  isApplied: boolean;
  onToggleSelection?: (job: Job) => void;
  onTrackApplication?: (job: Job) => Promise<void> | void;
  onRequireAuth?: (job: Job) => void;
  onOpenDetails?: (job: Job) => void;
  onShareJob?: (job: Job) => void;
}

export function JobActions({
  job,
  layout,
  isAuthenticated,
  isApplicationsLoaded,
  isApplied,
  onTrackApplication,
  onRequireAuth,
  onShareJob,
}: JobActionsProps) {
  const jobUrl = getJobExternalUrl(job);
  const pdfUrl = getJobPdfUrl(job);

  const handleTrackApplication = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.(job);
      return;
    }
    await onTrackApplication?.(job);
  };

  if (layout === "mobile") {
    // Two rows became one: a primary action and icon-only secondary ones. The
    // old card stacked four full-width buttons, which made each offer ~300 px tall.
    return (
      <div
        className="flex items-center gap-1.5"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        role="group"
        aria-label="Actions sur l'offre"
      >
        <Button
          type="button"
          variant={isApplied ? "secondary" : "default"}
          size="sm"
          className="h-9 min-w-0 flex-1 text-xs sm:text-sm"
          onClick={() => void handleTrackApplication()}
          disabled={!isApplicationsLoaded}
        >
          <Send data-icon="inline-start" className={isApplied ? "fill-current" : undefined} />
          <span className="truncate">{isApplied ? "Suivie" : "Ajouter au suivi"}</span>
        </Button>

        {onShareJob ? (
          <IconAction label="Partager dans les messages" onClick={() => onShareJob(job)}>
            <MessagesSquare />
          </IconAction>
        ) : null}

        {pdfUrl ? (
          <IconLink label="Télécharger le PDF" href={pdfUrl}>
            <FileText />
          </IconLink>
        ) : null}

        <IconLink label="Ouvrir l'offre sur le site" href={jobUrl} emphasis>
          <ExternalLink />
        </IconLink>
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-end gap-1 sm:gap-2"
      onClick={(event) => event.stopPropagation()}
    >
      <OfferFeedback
        offerId={job.id}
        isAuthenticated={isAuthenticated}
        onRequireAuth={() => onRequireAuth?.(job)}
      />
      <ActionTooltip label={isApplied ? "Déjà dans le suivi" : "Ajouter au suivi"}>
        <Button
          variant={isApplied ? "success" : "outline"}
          size="icon-sm"
          className="rounded-md"
          onClick={() => void handleTrackApplication()}
          aria-label={isApplied ? "Déjà dans le suivi" : "Ajouter au suivi"}
          disabled={!isApplicationsLoaded}
        >
          <Send className={isApplied ? "fill-current" : undefined} />
        </Button>
      </ActionTooltip>

      {onShareJob ? (
        <ActionTooltip label="Partager dans les messages">
          <Button
            variant="outline"
            size="icon-sm"
            className="rounded-md"
            onClick={() => onShareJob(job)}
            aria-label="Partager dans les messages"
          >
            <MessagesSquare />
          </Button>
        </ActionTooltip>
      ) : null}

      {pdfUrl ? (
        <ActionTooltip label="Télécharger le PDF">
          <Button variant="outline" size="icon-sm" className="rounded-md" asChild>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Télécharger le PDF"
            >
              <FileText />
            </a>
          </Button>
        </ActionTooltip>
      ) : null}

      <ActionTooltip label="Ouvrir l'offre sur le site">
        <Button variant="default" size="icon-sm" asChild className="rounded-md">
          <a
            href={jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ouvrir l'offre sur le site"
          >
            <ExternalLink />
          </a>
        </Button>
      </ActionTooltip>
    </div>
  );
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="size-9 shrink-0 rounded-lg"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
}

function IconLink({
  label,
  href,
  children,
  emphasis = false,
}: {
  label: string;
  href: string;
  children: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <Button
      variant={emphasis ? "default" : "outline"}
      size="icon"
      className="size-9 shrink-0 rounded-lg"
      asChild
    >
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
        {children}
      </a>
    </Button>
  );
}

function ActionTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
