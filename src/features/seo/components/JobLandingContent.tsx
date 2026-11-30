import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CONTRACT_TYPE_LABELS, normalizeContractType } from "@/lib/contractType";
import type { JobLandingPage } from "@/lib/seo/jobLandingPages";


const dateFormatter = new Intl.DateTimeFormat("fr-BE", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Server-rendered content for a public family/city landing page. */
export function JobLandingContent({ data }: { data: JobLandingPage }) {
  const { family, city, jobs, total } = data;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 lg:px-8">
      <header className="space-y-3">
        <p className="text-sm font-medium text-primary">Offres d&apos;emploi</p>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          {family.label}
          {city ? ` à ${city.label}` : ""}
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          {total > 0
            ? `${total} offre${total > 1 ? "s" : ""} correspondant à « ${family.label.toLowerCase()} »${
                city ? ` à ${city.label}` : " en Belgique"
              }, mise${total > 1 ? "s" : ""} à jour depuis le Forem.`
            : `Aucune offre « ${family.label.toLowerCase()} »${
                city ? ` à ${city.label}` : ""
              } pour le moment.`}
        </p>
        <Button asChild variant="outline" className="w-fit">
          <Link href={`/?kw=${encodeURIComponent(family.triggers[0] ?? family.id)}`}>
            Affiner cette recherche
            <ArrowRight className="ml-2 size-4" aria-hidden />
          </Link>
        </Button>
      </header>

      {jobs.length > 0 ? (
        <ul className="grid gap-3">
          {jobs.map((job) => (
            <li key={job.id}>
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/offres/${job.id}`}
                        className="font-semibold underline-offset-2 hover:text-primary hover:underline"
                      >
                        {job.title}
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {job.company || "Entreprise non précisée"}
                      </p>
                    </div>
                    <Badge variant="secondary">\n                      {CONTRACT_TYPE_LABELS[normalizeContractType(job.contractType)]}\n                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden />
                      {job.location}
                    </span>
                    <span>{dateFormatter.format(new Date(job.publicationDate))}</span>
                    {job.duplicateCount && job.duplicateCount > 1 ? (
                      <Badge variant="secondary">{job.duplicateCount} annonces similaires</Badge>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Essayez une famille proche ou élargissez la zone géographique depuis{" "}
            <Link href="/" className="font-medium underline underline-offset-2">
              la recherche principale
            </Link>
            .
          </CardContent>
        </Card>
      )}

      <footer className="border-t border-border/60 pt-6 text-sm text-muted-foreground">
        <p>
          Les offres proviennent du Forem via le jeu de données Open Data Wallonie-Bruxelles.
          La recherche est élargie au champ lexical du métier ; les doublons d&apos;agences sont
          regroupés.
        </p>
      </footer>
    </main>
  );
}
