"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ContractTypeBadge } from "@/components/jobs/ContractTypeBadge";
import { contractBadgeLabel } from "@/features/jobs/utils/contractLabel";
import type { Job } from "@/types/job";

/**
 * Three offers close to the one being read.
 *
 * In the panel they reopen the panel with the selected offer (the URL follows);
 * on the public page they are plain links to the dedicated pages.
 */
export function SimilarOffers({
  jobs,
  onSelect,
}: {
  jobs: Job[];
  onSelect?: (job: Job) => void;
}) {
  if (jobs.length === 0) return null;

  return (
    <section className="flex flex-col gap-2" aria-labelledby="similar-offers">
      <h3 id="similar-offers" className="text-sm font-semibold text-foreground">
        Offres similaires
      </h3>
      <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
        {jobs.map((job) => {
          const content = (
            <>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                  {job.title}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {job.company || "Entreprise non précisée"} · {job.location}
                </span>
              </div>
              <ContractTypeBadge contractType={contractBadgeLabel(job)} />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </>
          );

          return (
            <li key={job.id}>
              {onSelect ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
                  onClick={() => onSelect(job)}
                >
                  {content}
                </button>
              ) : (
                <Link
                  href={`/offres/${job.id}`}
                  className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40"
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
