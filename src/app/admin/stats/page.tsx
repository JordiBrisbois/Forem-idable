import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BarChart3, CheckCircle2, Database, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatsRefreshButton } from "@/features/stats/components/StatsRefreshButton";
import { getCurrentUserReadOnly } from "@/lib/server/auth";
import { isAdmin } from "@/lib/authz";
import { isMfaSatisfied } from "@/lib/auth/permissions";
import { isMfaEnforcementDisabled } from "@/lib/server/auth/enforcement";
import { getAdminQualityStats, getLatestSnapshot } from "@/lib/server/stats/repository";
import { formatStatNumber, formatStatPercent } from "@/lib/stats/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Statistiques — administration",
  robots: { index: false, follow: false },
};

function formatAge(minutes: number | null): string {
  if (minutes === null) return "date inconnue";
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `il y a ${hours} h` : `il y a ${Math.round(hours / 24)} j`;
}

function MetricRow({
  label,
  value,
  total,
  hint,
}: {
  label: string;
  value: number;
  total: number | null;
  hint: string;
}) {
  const ratio = total && total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="flex flex-col gap-1.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm text-foreground">{label}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </div>
        <span className="shrink-0 text-sm tabular-nums text-foreground">
          {formatStatNumber(value)}
          {total ? (
            <span className="ml-2 text-xs text-muted-foreground">
              {formatStatPercent(value, total)}
            </span>
          ) : null}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-[var(--chart-3)]"
          style={{ width: `${Math.max(1, Math.min(100, ratio))}%` }}
        />
      </div>
    </div>
  );
}

export default async function AdminStatsPage() {
  const user = await getCurrentUserReadOnly();
  if (!user || !isAdmin(user.role)) redirect("/admin");
  if (!isMfaSatisfied(user) && !isMfaEnforcementDisabled()) {
    redirect("/account#securite");
  }

  const [quality, snapshot] = await Promise.all([getAdminQualityStats(), getLatestSnapshot()]);
  const covered = quality.totalOffers > 0 ? quality.detailsCached / quality.totalOffers : 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
            Administration
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Statistiques et qualité du miroir
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Les compteurs de qualité sont calculés en direct sur le miroir ; les agrégats publics
            viennent du dernier instantané.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/stats">
              <BarChart3 data-icon="inline-start" />
              Page publique
            </Link>
          </Button>
          <StatsRefreshButton />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-sm">
          <CardHeader>
            <CardDescription>Offres dans le miroir</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatStatNumber(quality.totalOffers)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardDescription>Fiches complètes en cache</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatStatPercent(quality.detailsCached, quality.totalOffers)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {formatStatNumber(quality.detailsCached)} offres sur{" "}
              {formatStatNumber(quality.totalOffers)} · chargées à la demande
            </p>
          </CardHeader>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardDescription>Dernière synchronisation</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl">
              {quality.lastSyncStatus === "success" ? (
                <CheckCircle2 className="size-5 text-emerald-500" aria-hidden />
              ) : (
                <TriangleAlert className="size-5 text-amber-500" aria-hidden />
              )}
              {formatAge(quality.ageMinutes)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Statut : {quality.lastSyncStatus ?? "inconnu"}
            </p>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="size-4 text-muted-foreground" aria-hidden />
              Qualité des données
            </CardTitle>
            <CardDescription>
              Ce qui manque au miroir, et qui dégrade la recherche ou les statistiques.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 pt-0">
            <MetricRow
              label="Offres sans coordonnées"
              value={quality.missingCoordinates}
              total={quality.totalOffers}
              hint="Exclues du tri « autour de moi »"
            />
            <MetricRow
              label="Offres sans employeur"
              value={quality.missingCompany}
              total={quality.totalOffers}
              hint="Nom d'employeur absent du jeu de données"
            />
            <MetricRow
              label="Offres sans date de publication"
              value={quality.missingPublicationDate}
              total={quality.totalOffers}
              hint="Non triables par date"
            />
            <MetricRow
              label="Offres sans lieu"
              value={quality.missingLocation}
              total={quality.totalOffers}
              hint="Ni commune ni libellé de lieu"
            />
            <MetricRow
              label="Offres périmées"
              value={quality.staleOffers}
              total={quality.totalOffers}
              hint="Non vues lors d'une synchronisation depuis 36 h"
            />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Couverture et instantané</CardTitle>
            <CardDescription>
              Les fiches complètes sont chargées quand une offre est ouverte : ce taux n&apos;est
              pas un objectif de remplissage.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Fiches en cache (à la demande)</span>
              <Badge variant={covered >= 0.8 ? "secondary" : "outline"}>
                {formatStatPercent(quality.detailsCached, quality.totalOffers)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Offres qui ferment sous 7 jours</span>
              <span className="tabular-nums">{formatStatNumber(quality.expiringSoon)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Jour de l&apos;instantané</span>
              <span className="tabular-nums">{snapshot?.day ?? "aucun"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Offres de l&apos;instantané</span>
              <span className="tabular-nums">
                {formatStatNumber(snapshot?.totalOffers ?? null)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Calculé le</span>
              <span className="text-xs">
                {snapshot
                  ? new Intl.DateTimeFormat("fr-BE", {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(new Date(snapshot.computedAt))
                  : "—"}
              </span>
            </div>
            {!snapshot ? (
              <p className="text-xs text-amber-600">
                Aucun instantané : lance un recalcul ou attends la prochaine synchronisation.
              </p>
            ) : null}
            <Button asChild variant="ghost" size="sm" className="w-fit px-0">
              <Link href="/admin">
                <ArrowLeft data-icon="inline-start" />
                Retour à l&apos;administration
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
