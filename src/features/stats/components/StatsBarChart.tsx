"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { formatStatNumber } from "@/lib/stats/format";

type CategoryTickProps = {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  maxChars: number;
};

/**
 * Category label with the full text in a native tooltip.
 *
 * Recharts only triggers its chart tooltip over the plotted area, so hovering the
 * axis label did nothing. A `<title>` on the text gives the full name everywhere,
 * including when the label is truncated.
 */
function CategoryTick({ x = 0, y = 0, payload, maxChars }: CategoryTickProps) {
  const full = String(payload?.value ?? "");
  const label = full.length > maxChars ? `${full.slice(0, maxChars - 1)}…` : full;

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-8}
        dy={4}
        textAnchor="end"
        className="fill-muted-foreground text-xs"
      >
        <title>{full}</title>
        {label}
      </text>
    </g>
  );
}

interface BarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: { name?: string; value?: number } }>;
  label: string;
}

function BarTooltip({ active, payload, label }: BarTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="max-w-[16rem] rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="break-words font-medium text-foreground">{item.name}</p>
      <p className="text-muted-foreground">
        {formatStatNumber(item.value ?? 0)} {label.toLowerCase()}
      </p>
    </div>
  );
}

/**
 * Horizontal bars for ranked categories (sectors, communes, languages…).
 *
 * The axis width follows the longest label (capped), the tick is shortened but
 * the tooltip always shows the full name, and the bar can link to the matching
 * search. Horizontal rather than vertical because these labels are long.
 */
export function StatsBarChart({
  data,
  label,
  color = "var(--chart-1)",
  height = 240,
  linkParam,
}: {
  data: Array<{ name: string; value: number }>;
  label: string;
  color?: string;
  height?: number;
  /** Search parameter to set when a bar is clicked (e.g. `secteur`). */
  linkParam?: string;
}) {
  const router = useRouter();

  const longest = useMemo(
    () => data.reduce((max, entry) => Math.max(max, entry.name.length), 0),
    [data]
  );
  // Recharts cannot wrap category ticks: a fitted width plus an ellipsis keeps
  // the card intact, and the tooltip carries the full label.
  const axisWidth = Math.min(168, Math.max(96, longest * 6.4));
  const maxChars = Math.max(8, Math.floor((axisWidth - 12) / 6.4));

  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  const config: ChartConfig = { value: { label, color } };

  const openSearch = (name: string) => {
    if (!linkParam) return;
    router.push(`/?${linkParam}=${encodeURIComponent(name)}`);
  };

  return (
    <ChartContainer
      config={config}
      className={cn("w-full", linkParam && "cursor-pointer")}
      style={{ height }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 64, bottom: 4, left: 0 }}
        barCategoryGap={6}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          tickLine={false}
          axisLine={false}
          width={axisWidth}
          tick={<CategoryTick maxChars={maxChars} />}
        />
        <Tooltip cursor={false} content={<BarTooltip label={label} />} />
        <Bar
          dataKey="value"
          fill={color}
          radius={[0, 6, 6, 0]}
          maxBarSize={18}
          onClick={(entry: unknown) => {
            const name = (entry as { name?: string })?.name;
            if (name) openSearch(name);
          }}
        >
          <LabelList
            dataKey="value"
            position="right"
            className="fill-muted-foreground"
            fontSize={11}
            formatter={(value) => formatStatNumber(Number(value))}
          />
        </Bar>
      </BarChart>
      {/* Recharts' own tooltip is bypassed: it hides the category for long labels. */}
      <div className="sr-only">
        {data.map((entry) => `${entry.name} : ${entry.value}`).join(" · ")}
      </div>
    </ChartContainer>
  );
}
