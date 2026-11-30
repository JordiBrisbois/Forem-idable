import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JOB_FAMILIES } from "@/lib/server/offers/taxonomy";

export const metadata: Metadata = {
  title: "Offres d'emploi par métier",
  description:
    "Parcourez les offres d'emploi du Forem par famille de métiers : informatique, construction, santé, logistique, industrie et plus.",
  alternates: { canonical: "/emplois" },
};

export default function LandingIndexPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 lg:px-8">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">Offres d&apos;emploi</p>
        <h1 className="text-3xl font-black tracking-tight">Parcourir par métier</h1>
        <p className="max-w-2xl text-muted-foreground">
          Chaque famille regroupe les intitulés, synonymes et outils du métier. Les offres sont
          issues du Forem et mises à jour automatiquement.
        </p>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {JOB_FAMILIES.map((family) => (
          <li key={family.id}>
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{family.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <Link
                  href={`/emplois/${family.id}`}
                  className="text-sm font-medium text-primary underline-offset-2 hover:underline"
                >
                  Voir les offres
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
