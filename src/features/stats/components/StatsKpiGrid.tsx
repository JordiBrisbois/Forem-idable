import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatStatNumber } from "@/lib/stats/format";

export interface StatKpi {
  label: string;
  value: number | null;
  hint?: string;
  icon: LucideIcon;
}

/** The four numbers a visitor should understand in two seconds. */
export function StatsKpiGrid({ items }: { items: StatKpi[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label} className="gap-0 py-4 shadow-sm">
          <CardContent className="flex items-start justify-between gap-3 px-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {item.label}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground sm:text-3xl">
                {formatStatNumber(item.value)}
              </p>
              {item.hint ? (
                <p className="text-xs text-muted-foreground">{item.hint}</p>
              ) : null}
            </div>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <item.icon className="size-4" aria-hidden />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
