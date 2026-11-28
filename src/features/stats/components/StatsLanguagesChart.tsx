"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { chartColor } from "@/features/stats/chartPalette";
import { formatLanguageLabel } from "@/lib/stats/format";
import type { RegionalLanguages } from "@/lib/stats/types";

/**
 * Which languages employers ask for, region by region.
 *
 * A grouped bar chart answers the question a Walloon reader actually has: "do I
 * need Dutch for this job here?" — so the regions are on the X axis rather than
 * the languages.
 */
export function StatsLanguagesChart({ regions }: { regions: RegionalLanguages[] }) {
  const relevant = regions.filter((region) => region.region !== "Non précisé").slice(0, 4);
  const languages = Array.from(
    new Set(relevant.flatMap((region) => region.languages.map((entry) => entry.key)))
  ).slice(0, 4);

  const data = relevant.map((region) => {
    const row: Record<string, string | number> = { region: region.region };
    for (const language of languages) {
      row[language] =
        region.languages.find((entry) => entry.key === language)?.count ?? 0;
    }
    return row;
  });

  const config: ChartConfig = Object.fromEntries(
    languages.map((language, index) => [
      language,
      { label: formatLanguageLabel(language), color: chartColor(index + 1) },
    ])
  );

  if (data.length === 0 || languages.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  return (
    <ChartContainer config={config} className="h-[260px] w-full">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="region" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {languages.map((language, index) => (
          <Bar
            key={language}
            dataKey={language}
            fill={chartColor(index + 1)}
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
