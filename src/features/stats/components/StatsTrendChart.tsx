"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDayShort, lastDays, sumPublished } from "@/lib/stats/format";
import type { DailyPoint } from "@/lib/stats/types";

const chartConfig = {
  published: { label: "Publiées ce jour-là", color: "var(--chart-1)" },
  newOffers: { label: "Vues pour la première fois", color: "var(--chart-2)" },
} satisfies ChartConfig;

/**
 * Publication rhythm over the selected window.
 *
 * Two series: what the Forem published that day, and what entered our mirror for
 * the first time (which also covers offers published earlier).
 */
export function StatsTrendChart({ history }: { history: DailyPoint[] }) {
  const [range, setRange] = useState<30 | 90>(30);

  const data = useMemo(
    () =>
      lastDays(history, range).map((point) => ({
        day: point.day,
        label: formatDayShort(point.day),
        published: point.publishedOffers,
        newOffers: point.newOffers,
      })),
    [history, range]
  );

  const total = useMemo(() => sumPublished(lastDays(history, range)), [history, range]);
  const best = useMemo(
    () => data.reduce((max, point) => (point.published > max.published ? point : max), data[0]),
    [data]
  );

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Aucun historique disponible pour le moment.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{total.toLocaleString("fr-BE")}</span> offres
          publiées sur {range} jours
          {best ? (
            <>
              {" "}
              · pic le {formatDayShort(best.day)} ({best.published})
            </>
          ) : null}
        </p>
        <Tabs
          value={String(range)}
          onValueChange={(value) => setRange(Number(value) === 90 ? 90 : 30)}
        >
          <TabsList>
            <TabsTrigger value="30">30 jours</TabsTrigger>
            <TabsTrigger value="90">90 jours</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <ChartContainer config={chartConfig} className="h-[260px] w-full">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="published-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={24}
          />
          <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent labelKey="published" indicator="line" />}
          />
          <Area
            dataKey="published"
            type="monotone"
            fill="url(#published-fill)"
            stroke="var(--chart-1)"
            strokeWidth={2}
            name="Publiées"
          />
          <Area
            dataKey="newOffers"
            type="monotone"
            fill="transparent"
            stroke="var(--chart-2)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            name="Nouvelles dans le miroir"
          />
        </AreaChart>
      </ChartContainer>

      <p className="text-xs text-muted-foreground">
        La courbe pleine compte les offres publiées ce jour-là ; la pointillée, celles que le miroir
        a vues pour la première fois (elles peuvent avoir été publiées avant).
      </p>

      <table className="sr-only">
        <caption>Offres publiées par jour</caption>
        <thead>
          <tr>
            <th scope="col">Jour</th>
            <th scope="col">Publiées</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.day}>
              <td>{point.day}</td>
              <td>{point.published}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
