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
import { formatLanguageLabel, formatStatNumber } from "@/lib/stats/format";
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
    new Set(relevant.flatMap((region) => region.languages.map((entry) => entry.key))),
  ).slice(0, 4);

  const data = relevant.map((region) => {
    const row: Record<string, string | number> = { region: region.region };
    for (const language of languages) {
      row[language] = region.languages.find((entry) => entry.key === language)?.count ?? 0;
    }
    return row;
  });

  const config: ChartConfig = Object.fromEntries(
    languages.map((language, index) => [
      language,
      { label: formatLanguageLabel(language), color: chartColor(index + 1) },
    ]),
  );

  if (data.length === 0 || languages.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  const shortRegion = (region: string) => (region === "Bruxelles-Capitale" ? "Bruxelles" : region);

  return (
    <>
      <div className="hidden min-w-0 sm:block">
        <ChartContainer config={config} className="h-[260px] w-full min-w-0">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="region"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={0}
              fontSize={11}
              tickFormatter={shortRegion}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              allowDecimals={false}
              tickFormatter={(value) =>
                Number(value).toLocaleString("fr-BE", { notation: "compact" })
              }
            />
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
      </div>

      <div className="flex flex-col gap-4 sm:hidden">
        {relevant.map((region) => (
          <div key={region.region}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-medium">{region.region}</p>
              <span className="text-xs text-muted-foreground">
                {formatStatNumber(region.total)} offres
              </span>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5">
              {region.languages.slice(0, 3).map((language) => (
                <li key={language.key} className="flex items-center gap-2 text-xs">
                  <span
                    className="size-2.5 shrink-0 rounded-[3px]"
                    style={{
                      backgroundColor: chartColor(languages.indexOf(language.key) + 1),
                    }}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {formatLanguageLabel(language.key)}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatStatNumber(language.count)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
