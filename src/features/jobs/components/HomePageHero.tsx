import { Badge } from "@/components/ui/badge";

const valueProps = [
  "Recherche avancée",
  "Filtres géographiques",
  "Suivi des candidatures",
  "Relances et entretiens",
];

export function HomePageHero() {
  return (
    <section className="flex flex-col gap-3 rounded-[28px] border border-border/60 bg-linear-to-br from-card via-card to-muted/20 p-4 shadow-sm sm:gap-4 sm:p-8">
      <div className="hidden flex-wrap gap-2 sm:flex">
        {valueProps.map((item, index) => (
          <Badge
            key={item}
            variant="outline"
            className={`rounded-full bg-background/70 px-3 py-1 ${index > 1 ? "hidden sm:inline-flex" : ""}`}
          >
            {item}
          </Badge>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="max-w-4xl text-2xl font-black tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          <span className="sm:hidden">Trouvez votre prochain job.</span>
          <span className="hidden sm:inline">
            Trouvez votre prochain défi sans perdre le fil de vos candidatures.
          </span>
        </h1>
        <p className="hidden max-w-3xl text-base leading-7 text-muted-foreground sm:block sm:text-lg">
          Recherchez parmi des milliers d&apos;offres en Wallonie et au-delà, comparez les pistes
          utiles, puis passez directement de la veille au suivi personnel ou coach.
        </p>
      </div>
    </section>
  );
}
