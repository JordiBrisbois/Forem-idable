"use client";

import { ExternalLink, FileText, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Job } from "@/types/job";

interface OfferActionsBase {
  job: Job;
  mailtoHref: string;
  pdfUrl: string | null;
  externalHref: string;
  externalLabel?: string;
}

type OfferActionsProps = OfferActionsBase &
  (
    | {
        /** Inside the app: the primary action is "add to my applications". */
        primary?: "track";
        applied: boolean;
        isAuthenticated: boolean;
        isApplicationsLoaded: boolean;
        onTrackApplication: (job: Job) => Promise<void> | void;
        onRequireAuth?: () => void;
      }
    | {
        /** Public page: the primary action is applying on the official site. */
        primary: "apply";
      }
  );

/**
 * The one action bar for an offer, used by the side panel and the public page.
 *
 * Mobile keeps two rows at most: one primary action, then icon-only secondary
 * actions with accessible labels. Before this, the panel stacked four
 * full-width buttons and the page used a different order, which is exactly the
 * inconsistency the mobile review flagged.
 */
export function OfferActions(props: OfferActionsProps) {
  const { job, mailtoHref, pdfUrl, externalHref, externalLabel = "Voir sur le Forem" } = props;
  const isApply = props.primary === "apply";

  const handleTrack = async () => {
    if (isApply) return;
    if (!props.isAuthenticated) {
      props.onRequireAuth?.();
      return;
    }
    await props.onTrackApplication(job);
  };

  return (
    <div className="flex flex-col gap-2">
      {isApply ? (
        <Button asChild className="h-10 w-full">
          <a href={externalHref} target="_blank" rel="noopener noreferrer">
            <ExternalLink data-icon="inline-start" />
            Postuler sur le Forem
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant={props.applied ? "secondary" : "default"}
          className="h-10 w-full"
          onClick={() => void handleTrack()}
          disabled={!props.isApplicationsLoaded}
        >
          <Send
            data-icon="inline-start"
            className={props.applied ? "fill-current" : undefined}
          />
          {props.applied ? "Déjà dans le suivi" : "Ajouter au suivi"}
        </Button>
      )}

      <div className="flex items-center gap-2">
        <Button variant="outline" className="h-10 flex-1 px-2 sm:px-3" asChild>
          <a href={mailtoHref} aria-label="Partager par email">
            <Mail data-icon="inline-start" />
            <span className="hidden sm:inline">Email</span>
          </a>
        </Button>

        {pdfUrl ? (
          <Button variant="outline" className="h-10 flex-1 px-2 sm:px-3" asChild>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ouvrir le PDF"
            >
              <FileText data-icon="inline-start" />
              <span className="hidden sm:inline">PDF</span>
            </a>
          </Button>
        ) : null}

        {isApply ? null : (
          <Button variant="outline" className="h-10 flex-1 px-2 sm:px-3" asChild>
            <a
              href={externalHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={externalLabel}
            >
              <ExternalLink data-icon="inline-start" />
              <span className="hidden sm:inline">{externalLabel}</span>
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
