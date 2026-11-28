import { Building2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatStatNumber, formatStatPercent } from "@/lib/stats/format";
import type { EmployerEntry } from "@/lib/stats/types";

/**
 * Employers with the most open offers.
 *
 * Kept as a table rather than a chart: the useful information is the name, and a
 * bar chart of company names is unreadable once they are long.
 */
export function StatsEmployersTable({
  employers,
  total,
}: {
  employers: EmployerEntry[];
  total: number | null;
}) {
  return (
    <Card className="h-full shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Building2 className="size-4 text-muted-foreground" aria-hidden />
          Employeurs qui recrutent le plus
        </CardTitle>
        <CardDescription>
          Nombre d&apos;offres ouvertes dans le miroir. Les agences d&apos;intérim y sont
          naturellement surreprésentées.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {employers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune donnée.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {employers.map((employer) => (
              <li key={employer.name} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-foreground">{employer.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatStatNumber(employer.count)} · {formatStatPercent(employer.count, total)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[var(--chart-1)]"
                    style={{
                      width: `${Math.max(2, ((employer.count / (employers[0]?.count || 1)) * 100))}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
