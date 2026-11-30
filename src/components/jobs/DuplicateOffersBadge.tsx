"use client";

import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Job } from "@/types/job";
import { getDuplicateOffers } from "@/services/api/offersClient";

interface DuplicateOffersBadgeProps {
  job: Job;
  onOpenDetails?: (job: Job) => void;
}

/**
 * Shows "N annonces similaires" for a grouped offer and lists the sources.
 * The main table keeps one canonical row; this dialog is the escape hatch.
 */
export function DuplicateOffersBadge({ job, onOpenDetails }: DuplicateOffersBadgeProps) {
  const [open, setOpen] = useState(false);
  const [jobs, setJobs] = useState<Job[] | null>(null);

  const count = job.duplicateCount ?? 1;

  useEffect(() => {
    if (!open || !job.duplicateKey) return;

    let active = true;
    void getDuplicateOffers(job.duplicateKey)
      .then((result) => {
        if (active) setJobs(result);
      })
      .catch(() => {
        if (active) setJobs([job]);
      });

    return () => {
      active = false;
    };
  }, [open, job]);

  if (count <= 1 || !job.duplicateKey) return null;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 gap-1 px-1.5 text-[11px] text-muted-foreground"
        onClick={(event) => {
          event.stopPropagation();
          setJobs(null);
          setOpen(true);
        }}
      >
        <Copy className="size-3" aria-hidden />
        {count} annonces similaires
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[80vh] overflow-y-auto sm:max-w-lg"
          onClick={(event) => event.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Annonces similaires</DialogTitle>
            <DialogDescription>
              Le même poste peut être publié par plusieurs agences. Voici les {count} annonces
              regroupées.
            </DialogDescription>
          </DialogHeader>

          {jobs === null ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {(jobs ?? []).map((candidate) => (
                <li
                  key={candidate.id}
                  className="flex flex-col gap-1 rounded-lg border border-border/60 p-3"
                >
                  <span className="text-sm font-medium">{candidate.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {candidate.company || "Entreprise non précisée"} · {candidate.location}
                  </span>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {onOpenDetails ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setOpen(false);
                          onOpenDetails(candidate);
                        }}
                      >
                        Voir l&apos;offre
                      </Button>
                    ) : null}
                    <Button asChild variant="ghost" size="sm">
                      <a href={candidate.url} target="_blank" rel="noopener noreferrer">
                        Source
                      </a>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
