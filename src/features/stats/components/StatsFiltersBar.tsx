"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, FilterX, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatStatNumber } from "@/lib/stats/format";
import {
  buildStatsQuery,
  hasStatsFilters,
  STATS_REGIONS,
  type OfferStatsFilters,
} from "@/lib/stats/filters";

/**
 * Dynamic refiner for the statistics: contract labels, include/exclude mode and
 * region. State lives in the URL so a filtered view is shareable, and the server
 * recomputes the aggregates once per filter combination.
 */
export function StatsFiltersBar({
  filters,
  contracts,
  contractCounts = {},
}: {
  filters: OfferStatsFilters;
  contracts: string[];
  contractCounts?: Record<string, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const apply = (next: OfferStatsFilters) => {
    const current = new URLSearchParams(searchParams.toString());
    const query = buildStatsQuery(current, next);
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const toggleContract = (contract: string) => {
    const selected = filters.contracts.includes(contract)
      ? filters.contracts.filter((value) => value !== contract)
      : [...filters.contracts, contract];

    apply({
      ...filters,
      contracts: selected,
      excludeContracts: selected.length > 0 ? filters.excludeContracts : false,
    });
  };

  const active = hasStatsFilters(filters);

  return (
    <Card className="shadow-sm">
      <CardContent className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              <SlidersHorizontal className="size-3.5" aria-hidden />
              Filtrer
            </span>

            {contracts.map((contract) => {
              const selected = filters.contracts.includes(contract);
              return (
                <Button
                  key={contract}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "outline"}
                  className={
                    selected
                      ? "h-8 rounded-full shadow-sm ring-2 ring-primary/25"
                      : "h-8 rounded-full"
                  }
                  aria-pressed={selected}
                  onClick={() => toggleContract(contract)}
                >
                  {selected ? <Check data-icon="inline-start" className="size-3.5" /> : null}
                  {contract}
                  {contractCounts[contract] !== undefined ? (
                    <span
                      className={
                        selected
                          ? "ml-1 text-[0.7rem] opacity-80"
                          : "ml-1 text-[0.7rem] text-muted-foreground"
                      }
                    >
                      {formatStatNumber(contractCounts[contract])}
                    </span>
                  ) : null}
                </Button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            {filters.contracts.length > 0 ? (
              <div className="flex items-center gap-1 rounded-full border border-border/70 p-0.5">
                {(["include", "exclude"] as const).map((mode) => {
                  const isExclude = mode === "exclude";
                  const isActive = filters.excludeContracts === isExclude;
                  return (
                    <Button
                      key={mode}
                      type="button"
                      size="sm"
                      variant={isActive ? "default" : "ghost"}
                      className="h-7 rounded-full px-2 text-xs"
                      aria-pressed={isActive}
                      onClick={() => apply({ ...filters, excludeContracts: isExclude })}
                    >
                      {isExclude ? "Exclure" : "Inclure"}
                    </Button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span id="stats-region-label">Région</span>
              <Select
                value={filters.region ?? "all"}
                onValueChange={(value) =>
                  apply({ ...filters, region: value === "all" ? null : value })
                }
              >
                <SelectTrigger
                  className="h-8 w-[9.5rem] text-xs"
                  aria-labelledby="stats-region-label"
                >
                  <SelectValue placeholder="Toutes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {STATS_REGIONS.map((region) => (
                    <SelectItem key={region} value={region}>
                      {region}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {active ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2"
                onClick={() => apply({ contracts: [], excludeContracts: false, region: null })}
              >
                <FilterX data-icon="inline-start" />
                Réinitialiser
                <Badge variant="secondary" className="ml-1">
                  {filters.contracts.length + (filters.region ? 1 : 0)}
                </Badge>
              </Button>
            ) : null}
          </div>
        </div>

        {active ? (
          <p className="text-xs text-muted-foreground">
            Les chiffres ci-dessous portent uniquement sur les offres correspondant à ces filtres ;
            les parts sont recalculées sur ce sous-ensemble.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
