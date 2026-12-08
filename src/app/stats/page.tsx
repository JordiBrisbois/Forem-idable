import type { Metadata } from "next";
import { Briefcase, CalendarClock, Download, FilePlus2, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatsKpiGrid } from "@/features/stats/components/StatsKpiGrid";
import { StatsTrendChart } from "@/features/stats/components/StatsTrendChart";
import {
  ContractShareList,
  StatsContractChart,
} from "@/features/stats/components/StatsContractChart";
import { StatsBarChart } from "@/features/stats/components/StatsBarChart";
import { StatsRankedList } from "@/features/stats/components/StatsRankedList";
import { StatsLanguagesChart } from "@/features/stats/components/StatsLanguagesChart";
import { StatsEmployersTable } from "@/features/stats/components/StatsEmployersTable";
import { StatsExpiringCard } from "@/features/stats/components/StatsExpiringCard";
import { StatsMethodology } from "@/features/stats/components/StatsMethodology";
import { StatsFiltersBar } from "@/features/stats/components/StatsFiltersBar";
import { runtimeConfig } from "@/config/runtime";
import {
  getOfferStatsCached,
  refreshOfferStats,
} from "@/lib/server/stats/repository";
import {
  capitalizeLabel,
  formatSectorLabel,
  formatStatPercent,
  toChartData,
  topEntries,
} from "@/lib/stats/format";
import {
  EMPTY_STATS_FILTERS,
  hasStatsFilters,
  parseStatsFilters,
} from "@/lib/stats/filters";
import {
  JOB_FAMILY_LABEL_BY_ID,
  JOB_FAMILY_TRIGGER_BY_ID,
} from "@/lib/server/offers/taxonomy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Statistiques des offres — ${runtimeConfig.app.name}`,
  description:
    "Volume, contrats, régions, secteurs et langues demandées dans les offres du Forem, agrégés par cette instance.",
};

function sumLast(history: Array<{ newOffers: number; publishedOffers: number }>, days: number) {
  const slice = history.slice(-days);
  return {
    newOffers: slice.reduce((sum, point) => sum + point.newOffers, 0),
    published: slice.reduce((sum, point) => sum + point.publishedOffers, 0),
  };
}

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value) && value[0]) params.set(key, value[0]);
  }

  const filters = parseStatsFilters(params);
  const filtered = hasStatsFilters(filters);

  let { snapshot, history } = await getOfferStatsCached(filters).catch(() => ({
    snapshot: null,
    history: [],
  }));

  if (!snapshot && !filtered) {
    // First visit before any sync: build today's snapshot once rather than
    // showing an empty page.
    await refreshOfferStats().catch(() => null);
    ({ snapshot, history } = await getOfferStatsCached(EMPTY_STATS_FILTERS).catch(() => ({
      snapshot: null,
      history: [],
    })));
  }

  // Options always come from the unfiltered view, so the chips do not shrink
  // once a filter is applied.
  const baseline = filtered
    ? await getOfferStatsCached(EMPTY_STATS_FILTERS).catch(() => null)
    : { snapshot, history };
  const contractOptions = baseline?.snapshot
    ? Object.keys(baseline.snapshot.byContract).slice(0, 6)
    : [];

  if (!snapshot) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Statistiques en préparation</h1>
        <p className="text-sm text-muted-foreground">
          Les premiers agrégats seront disponibles après la prochaine synchronisation des offres.
        </p>
      </div>
    );
  }

  const week = sumLast(history, 7);
  const total = snapshot.totalOffers;
  const sectorEntries = topEntries(snapshot.bySector, 10).map((entry) => ({
    key: entry.key,
    label: formatSectorLabel(entry.key),
    value: entry.count,
    href: `/?secteur=${encodeURIComponent(entry.key)}`,
  }));
  const jobFamilyEntries = topEntries(snapshot.byJobFamily ?? {}, 12).map((entry) => ({
    key: entry.key,
    label: JOB_FAMILY_LABEL_BY_ID.get(entry.key) ?? capitalizeLabel(entry.key),
    value: entry.count,
    href: `/?kw=${encodeURIComponent(JOB_FAMILY_TRIGGER_BY_ID.get(entry.key) ?? entry.key)}`,
  }));

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-2">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Observatoire des offres
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Le marché du travail en chiffres
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
          {total !== null
            ? `${total.toLocaleString("fr-BE")} offres du Forem actuellement dans notre miroir, `
            : "Les offres du Forem actuellement dans notre miroir, "}
          analysées par contrat, région, secteur et langue demandée. Données agrégées, sans
          information personnelle.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="outline">
            Calculé le{" "}
            {new Intl.DateTimeFormat("fr-BE", {
              dateStyle: "short",
              timeStyle: "short",
            }).format(new Date(snapshot.computedAt))}
          </Badge>
          <Button asChild variant="outline" size="sm">
            <a href="/api/offers/stats/csv" download>
              <Download data-icon="inline-start" />
              Télécharger les données (CSV)
            </a>
          </Button>
        </div>
      </header>

      <StatsFiltersBar
        filters={filters}
        contracts={contractOptions}
        contractCounts={baseline?.snapshot?.byContract ?? {}}
      />

      <StatsKpiGrid
        items={[
          {
            label: filtered ? "Offres correspondantes" : "Offres ouvertes",
            value: total,
            hint: filtered ? "Selon les filtres actifs" : "Dernier instantané du miroir",
            icon: Briefcase,
          },
          {
            label: "Nouvelles (7 jours)",
            value: week.newOffers,
            hint: "Vues pour la première fois",
            icon: TrendingUp,
          },
          {
            label: "Publiées (7 jours)",
            value: week.published,
            hint: "Date de publication Forem",
            icon: FilePlus2,
          },
          {
            label: "Fermeture proche",
            value: snapshot.expiringSoon,
            hint: "Sous 7 jours",
            icon: CalendarClock,
          },
        ]}
      />

      <Card className="min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle>Rythme de publication</CardTitle>
          <CardDescription>
            Offres publiées chaque jour et offres entrées dans le miroir pour la première fois.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StatsTrendChart history={history} />
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle>Types de contrat</CardTitle>
            <CardDescription>
              Répartition des offres ouvertes, en nombre et en part.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <StatsContractChart byContract={snapshot.byContract} total={total} />
            </div>
            <div className="min-w-0 flex-1">
              <ContractShareList byContract={snapshot.byContract} total={total} />
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle>Régions</CardTitle>
            <CardDescription>Où se situent les offres du miroir.</CardDescription>
          </CardHeader>
          <CardContent>
            <StatsBarChart
              data={toChartData(snapshot.byRegion, 6)}
              label="Offres"
              color="var(--chart-3)"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle>Familles de métiers qui recrutent</CardTitle>
          <CardDescription>
            Offres regroupées par famille professionnelle d&apos;après l&apos;intitulé et le
            métier. Une offre peut appartenir à plusieurs familles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StatsRankedList
            data={jobFamilyEntries}
            total={total}
            columns={2}
            indicator="2"
          />
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle>Secteurs qui recrutent</CardTitle>
            <CardDescription>
              Dix secteurs les plus cités. Une offre peut mentionner plusieurs secteurs.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <StatsRankedList data={sectorEntries} total={total} />
            <p className="text-xs text-muted-foreground">
              Cliquez sur un secteur pour ouvrir les offres correspondantes.
            </p>
          </CardContent>
        </Card>

        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle>Communes les plus actives</CardTitle>
            <CardDescription>
              {formatStatPercent(
                toChartData(snapshot.byCommune, 15).reduce((sum, entry) => sum + entry.value, 0),
                total
              )}{" "}
              des offres sont concentrées dans ces quinze communes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StatsBarChart
              data={toChartData(snapshot.byCommune, 10).map((entry) => ({
                ...entry,
                name: capitalizeLabel(entry.name),
              }))}
              label="Offres"
              color="var(--chart-4)"
              height={300}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle>Langues demandées, par région</CardTitle>
          <CardDescription>
            Les trois langues les plus demandées dans chaque région, en nombre d&apos;offres.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StatsLanguagesChart regions={snapshot.languagesByRegion} />
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <StatsEmployersTable employers={snapshot.topEmployers} total={total} />
        <StatsExpiringCard count={snapshot.expiringSoon} />
      </div>

      <StatsMethodology computedAt={snapshot.computedAt} />
    </div>
  );
}
