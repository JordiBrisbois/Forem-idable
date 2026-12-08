"use client";

import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { formatStatNumber, formatStatPercent } from "@/lib/stats/format";

export interface SectorEntry {
  /** Raw stored key, used verbatim by the search filter. */
  key: string;
  /** Readable label shown to the reader. */
  label: string;
  value: number;
}

/**
 * Ranked sectors as a bar list rather than a bar chart.
 *
 * Sector names are long ("Réparation et installation de machines…"), and a chart
 * axis cannot wrap them: Recharts was truncating every label to 23 characters.
 * A list lets the label wrap, keeps the full name visible, and adds the share of
 * open offers — details the chart could not show without a tooltip.
 */
export function StatsSectorList({
  data,
  total,
}: {
  data: SectorEntry[];
  total: number | null;
}) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  const max = Math.max(...data.map((entry) => entry.value), 1);

  return (
    <ol className="flex flex-col gap-3">
      {data.map((entry, index) => (
        <li key={entry.key}>
          <Link
            href={`/?secteur=${encodeURIComponent(entry.key)}`}
            className="group flex flex-col gap-1.5"
          >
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
              className="h-1.5 bg-muted [&_[data-slot=progress-indicator]]:bg-[var(--chart-1)]"
            />
          </Link>
        </li>
      ))}
    </ol>
  );
}
