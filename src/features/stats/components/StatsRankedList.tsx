"use client";

import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatStatNumber, formatStatPercent } from "@/lib/stats/format";

export interface RankedEntry {
  /** Stable key (sector key, family id…). */
  key: string;
  /** Readable label shown to the reader. */
  label: string;
  value: number;
  /** Destination when the row is clickable (e.g. a filtered search). */
  href?: string;
}

/**
 * Ranked categories as a bar list rather than a bar chart.
 *
 * Names are long ("Réparation et installation de machines…") and a chart axis
 * cannot wrap them: Recharts truncated every label to 23 characters. A list lets
 * the label wrap, keeps the full name visible, and adds the share of open offers
 * — details a chart could only show in a tooltip.
 */
export function StatsRankedList({
  data,
  total,
  columns = 1,
  indicator = "1",
}: {
  data: RankedEntry[];
  total: number | null;
  /** 2 lays the list out in two columns from the `sm` breakpoint. */
  columns?: 1 | 2;
  /** Chart token used for the progress bar. */
  indicator?: "1" | "2";
}) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  const max = Math.max(...data.map((entry) => entry.value), 1);

  return (
    <ol
      className={cn(
        "flex flex-col gap-3",
        columns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8"
      )}
    >
      {data.map((entry, index) => {
        const content = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">
                  {index + 1}.
                </span>
                <span className="min-w-0 break-words text-sm text-foreground underline-offset-2 group-hover:underline">
                  {entry.label}
                </span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatStatNumber(entry.value)} · {formatStatPercent(entry.value, total)}
              </span>
            </div>
            <Progress
              value={(entry.value / max) * 100}
              className={cn(
                "h-1.5 bg-muted",
                indicator === "2"
                  ? "[&_[data-slot=progress-indicator]]:bg-[var(--chart-2)]"
                  : "[&_[data-slot=progress-indicator]]:bg-[var(--chart-1)]"
              )}
            />
          </>
        );

        return (
          <li key={entry.key}>
            {entry.href ? (
              <Link href={entry.href} className="group flex flex-col gap-1.5">
                {content}
              </Link>
            ) : (
              <div className="flex flex-col gap-1.5">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
