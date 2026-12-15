"use client";

import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { Job } from "@/types/job";
import { ContractTypeBadge } from "./ContractTypeBadge";
import { contractBadgeLabel } from "@/features/jobs/utils/contractLabel";
import { JobActions } from "./JobActions";
import { OfferFeedback } from "./OfferFeedback";
import { formatPublicationDateCompact } from "./jobTableUtils";

interface JobMobileCardProps {
  job: Job;
  isSelected: boolean;
  isAuthenticated: boolean;
  isApplicationsLoaded: boolean;
  isApplied: boolean;
  isSeen?: boolean;
  onToggleSelection?: (job: Job) => void;
  onTrackApplication?: (job: Job) => Promise<void> | void;
  onRequireAuth?: (job: Job) => void;
  onOpenDetails?: (job: Job) => void;
  onShareJob?: (job: Job) => void;
}

/**
 * One offer on mobile.
 *
 * Compact by design: one metadata row, a tappable title block, and a single
 * action row. The whole card opens the offer panel (keyboard included), and the
 * controls inside stop the propagation so a tap never does two things.
 */
export function JobMobileCard({
  job,
  isSelected,
  isAuthenticated,
  isApplicationsLoaded,
  isApplied,
  isSeen = false,
  onToggleSelection,
  onTrackApplication,
  onRequireAuth,
  onOpenDetails,
  onShareJob,
}: JobMobileCardProps) {
  const openDetails = onOpenDetails ? () => onOpenDetails(job) : undefined;

  return (
    <article
      className={cn(
        "rounded-2xl border border-border/70 bg-background p-3.5 transition-colors",
        openDetails ? "cursor-pointer hover:bg-muted/20 focus-visible:outline-2" : undefined,
        isSeen && "opacity-70",
      )}
      onClick={openDetails}
      onKeyDown={
        openDetails
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDetails();
              }
            }
          : undefined
      }
      role={openDetails ? "button" : undefined}
      tabIndex={openDetails ? 0 : undefined}
      aria-label={openDetails ? `Voir le détail de ${job.title}` : undefined}
    >
      <div className="flex items-center gap-2">
        <ContractTypeBadge contractType={contractBadgeLabel(job)} />
        <span className="text-xs text-muted-foreground">
          {formatPublicationDateCompact(job.publicationDate)}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <OfferFeedback
            offerId={job.id}
            isAuthenticated={isAuthenticated}
            onRequireAuth={() => onRequireAuth?.(job)}
          />
          {onToggleSelection ? (
            <label
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelection(job)}
                className="size-4 rounded border-border"
                aria-label="Sélectionner pour comparer"
              />
              Comparer
            </label>
          ) : null}
        </div>
      </div>

      <div className="mt-2 min-w-0">
        <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">
          {job.title}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
          <span className="truncate">{job.company || "Entreprise non précisée"}</span>
          <span aria-hidden>·</span>
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{job.location || "Lieu non précisé"}</span>
        </p>
      </div>

      <div className="mt-3">
        <JobActions
          job={job}
          layout="mobile"
          isSelected={isSelected}
          isAuthenticated={isAuthenticated}
          isApplicationsLoaded={isApplicationsLoaded}
          isApplied={isApplied}
          onToggleSelection={onToggleSelection}
          onTrackApplication={onTrackApplication}
          onRequireAuth={onRequireAuth}
          onOpenDetails={onOpenDetails}
          onShareJob={onShareJob}
        />
      </div>
    </article>
  );
}
