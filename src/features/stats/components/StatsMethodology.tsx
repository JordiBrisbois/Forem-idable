import Link from "next/link";
import { Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { runtimeConfig } from "@/config/runtime";

/**
 * Methodology and honesty block.
 *
 * A stats page that does not say what it counts, and what it cannot count, is a
 * trap: readers assume it covers the whole job market.
 */
export function StatsMethodology({ computedAt }: { computedAt: string | null }) {
  const computedLabel = computedAt
    ? new Intl.DateTimeFormat("fr-BE", {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date(computedAt))
    : null;

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Info className="size-4 text-muted-foreground" aria-hidden />
          Méthode et limites
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p>
          Ces chiffres portent uniquement sur les offres publiées par le{" "}
          <a
            className="underline underline-offset-2"
            href="https://www.odwb.be/explore/dataset/offres-d-emploi-forem/information/"
            target="_blank"
            rel="noreferrer"
          >
            Forem (jeu de données ODWB)
          </a>
          , sous licence CC BY-SA 4.0. Ce n&apos;est donc pas l&apos;ensemble du marché belge, et
          l&apos;intérim y est fortement représenté.
        </p>
        <p>
          Le jeu de données ne contient ni salaire, ni nombre de candidats : aucune statistique de
          rémunération ou de demande n&apos;est affichée, faute de source fiable.
        </p>
        <p>
          Les agrégats sont calculés une fois par synchronisation et mis en cache ; ils ne
          contiennent aucune donnée personnelle. L&apos;historique des offres disparues n&apos;est
          pas conservé, donc les totaux ne sont fiables que pour le jour courant.
        </p>
        <p className="text-xs">
          {computedLabel
            ? `Dernier calcul : ${computedLabel}.`
            : "Aucun calcul disponible pour le moment."}{" "}
          <Link className="underline underline-offset-2" href="/">
            Retour à la recherche
          </Link>
          {" · "}
          {runtimeConfig.app.name}
        </p>
      </CardContent>
    </Card>
  );
}
