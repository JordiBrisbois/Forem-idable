"use client";

import Link from "next/link";
import { Cell, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { chartColor } from "@/features/stats/chartPalette";
import { formatStatNumber, formatStatPercent, toChartData } from "@/lib/stats/format";

/**
 * Contract mix as a donut.
 *
 * The five biggest buckets keep the colours readable; everything else is merged
 * into "Autres" rather than shown as a long tail of tiny slices.
 */
export function StatsContractChart({
  byContract,
  total,
}: {
  byContract: Record<string, number>;
  total: number | null;
}) {
  const entries = toChartData(byContract, 5);
  const shown = entries.reduce((sum, entry) => sum + entry.value, 0);
  const rest = (total ?? shown) - shown;
  const data = rest > 0 ? [...entries, { name: "Autres", value: rest }] : entries;

  const config: ChartConfig = Object.fromEntries(
    data.map((entry, index) => [
      entry.name,
      { label: entry.name, color: chartColor(index) },
    ])
  );

  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  return (
    <ChartContainer config={config} className="mx-auto aspect-square h-[240px]">
      <PieChart>
        <ChartTooltip
          content={<ChartTooltipContent nameKey="name" hideLabel />}
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={58}
          outerRadius={92}
          paddingAngle={2}
          strokeWidth={0}
        >
          {data.map((entry, index) => (
            <Cell key={entry.name} fill={chartColor(index)} />
          ))}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
      </PieChart>
    </ChartContainer>
  );
}

export function ContractShareList({
  byContract,
  total,
}: {
  byContract: Record<string, number>;
  total: number | null;
}) {
  const entries = toChartData(byContract, 6);

  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {entries.map((entry, index) => (
        <li key={entry.name} className="flex items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-[3px]"
            style={{ backgroundColor: chartColor(index) }}
            aria-hidden
          />
          <Link
            href={`/?ct=${encodeURIComponent(entry.name)}`}
            className="min-w-0 flex-1 truncate text-foreground underline-offset-2 hover:underline"
          >
            {entry.name}
          </Link>
          <span className="tabular-nums text-muted-foreground">
            {formatStatNumber(entry.value)}
          </span>
          <span className="w-14 text-right text-xs tabular-nums text-muted-foreground">
            {formatStatPercent(entry.value, total)}
          </span>
        </li>
      ))}
    </ul>
  );
}
