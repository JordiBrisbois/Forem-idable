"use client";

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatStatNumber } from "@/lib/stats/format";

/**
 * Horizontal bars for ranked categories (sectors, communes, languages…).
 *
 * Horizontal rather than vertical because the labels are long: a vertical chart
 * would rotate them or truncate them to three letters.
 */
export function StatsBarChart({
  data,
  label,
  color = "var(--chart-1)",
  height = 240,
}: {
  data: Array<{ name: string; value: number }>;
  label: string;
  color?: string;
  height?: number;
}) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Aucune donnée.</p>;
  }

  const config: ChartConfig = { value: { label, color } };

  return (
    <ChartContainer config={config} className="w-full" style={{ height }}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 48, bottom: 4, left: 0 }}
        barCategoryGap={6}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          tickLine={false}
          axisLine={false}
          width={132}
          tickFormatter={(value: string) =>
            value.length > 20 ? `${value.slice(0, 19)}…` : value
          }
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent labelKey="value" hideLabel />}
        />
        <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} maxBarSize={18}>
          <LabelList
            dataKey="value"
            position="right"
            className="fill-muted-foreground"
            fontSize={11}
            formatter={(value) => formatStatNumber(Number(value))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
