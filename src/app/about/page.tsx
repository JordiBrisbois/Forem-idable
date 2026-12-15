import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Bot, Briefcase, Database, MapPinned, Scale } from "lucide-react";
import { runtimeConfig } from "@/config/runtime";
import {
  ContentPageHeader,
  ContentRail,
  ContentSection,
} from "@/components/content/ContentPageLayout";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const FEATURES: Array<{ title: string; description: string }> = [
  {
    title: "Recherche d'offres",
    description:
      "Miroir local du jeu Forem, filtres par contrat, régime, secteur et langue, recherche autour d'un lieu.",
  },
  {
    title: "Suivi des candidatures",
    description: "Statuts, notes, dates d'entretien et relances, conservés dans votre compte.",
  },
  {
    title: "Espace coach et cohortes",
    description:
      "Suivi collectif, priorités, exports CSV et synchronisation d'agenda pour les personnes autorisées.",
  },
  {
    title: "Messagerie",
    description: "Canaux de cohorte et messages privés, avec notifications en temps réel.",
  },
  {
    title: "Alertes email",
    description:
      "Une recherche enregistrée peut envoyer un seul email par jour, désinscription en un clic.",
  },
  {
    title: "CV et conseils IA",
    description:
      "Jusqu'à cinq CV, et une analyse facultative pour rapprocher un CV d'une offre. Aide à la décision, jamais de décision automatique.",
  },
  {
    title: "Statistiques",
    description:
      "Volume d'offres, contrats, régions et secteurs, filtrables et exportables en CSV.",
  },
  {
    title: "API externe",
    description: "Points d'accès en lecture seule pour le reporting, protégés par clé.",
  },
];

const JOB_SOURCES: Array<{ title: string; description: string; href: string }> = [
  {
    title: "Forem Open Data (ODWB / Opendatasoft)",
    description:
      "Source principale des offres. Le jeu est rapatrié dans une base locale ; la recherche ne contacte jamais l'API en direct.",
    href: "https://www.odwb.be/api/explore/v2.1/catalog/datasets/offres-d-emploi-forem",
  },
  {
    title: "Nomenclature des localisations (Le Forem)",
    description:
      "Enrichit le sélecteur de lieux avec régions, provinces, arrondissements, communes et localités.",
    href: "https://www.leforem.be/recherche-offres/api/Nomenclature/Localisations",
  },
  {
    title: "Adzuna",
    description:
      "Source complémentaire, activable par variable d'environnement et désactivée par défaut.",
    href: "https://developer.adzuna.com/docs/search",
  },
];

export default function AboutPage() {
  const { sourceUrl } = runtimeConfig.privacy;
  const projectLabel = runtimeConfig.app.name;
  const sourceRootUrl = sourceUrl.replace(/\/+$/, "");
  const isGitHubSourceRoot = /^https:\/\/github\.com\/[^/]+\/[^/]+$/i.test(sourceRootUrl);
  const sourceDocsUrl = isGitHubSourceRoot ? `${sourceRootUrl}/blob/main/DOCAPI.md` : sourceRootUrl;
  const jobSearchEnabled = runtimeConfig.features.jobSearch;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 animate-in fade-in duration-500">
      <ContentPageHeader
        badges={[
          { label: "Open Source", variant: "outline" },
          { label: "AGPL-3.0-only", variant: "secondary" },
        ]}
        title="À propos"
        description={`${projectLabel} est une plateforme d'accompagnement vers l'emploi : gestion des coachs et des cohortes, suivi des candidatures, messagerie et, si le module est activé, recherche d'offres. Chaque établissement héberge sa propre instance.`}
        meta={[
          { label: "Licence du code", value: "GNU AGPL-3.0-only" },
          { label: "Données d'offres", value: "Licences des fournisseurs" },
          { label: "Déploiement", value: "Auto-hébergé, mono-tenant" },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-8">
          <ContentSection
            id="plateforme"
            icon={Briefcase}
            title="Ce que fait la plateforme"
            description="Un espace unique pour l'accompagnement, du suivi individuel au pilotage de cohortes."
          >
            <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
              <p>
                {projectLabel} réunit dans un même espace la gestion des coachs, des cohortes et des
                bénéficiaires, le suivi des candidatures et la messagerie. Un utilisateur sans
                cohorte peut aussi s&apos;en servir en autonomie pour rechercher des offres et
                conserver ses candidatures.
              </p>
              <p>
                Le module de recherche d&apos;offres est optionnel. Quand il est activé, les offres
                proviennent de jeux de données publics, rapatriés dans une base locale afin de
                rester rapide et de ne pas dépendre d&apos;un service tiers à chaque requête.
              </p>
            </div>

            <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="flex flex-col gap-1 border-l-2 border-border/70 pl-4"
                >
                  <p className="text-sm font-semibold text-foreground">{feature.title}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{feature.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-xl border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
              <MapPinned
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <p>
                Les données d&apos;offres et de localisation dépendent de fournisseurs externes.
                Certaines offres peuvent être dupliquées, évoluer rapidement ou ne pas proposer de
                PDF officiel.
              </p>
            </div>
          </ContentSection>

          {jobSearchEnabled ? (
            <ContentSection
              id="sources"
              icon={Database}
              title="Sources et services externes"
              description="Les services tiers contactés par la plateforme, et pour quoi faire."
            >
              <ul className="flex flex-col divide-y divide-border/70">
                {JOB_SOURCES.map((source) => (
                  <li key={source.title} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-sm font-semibold text-foreground">{source.title}</p>
                      <a
                        href={source.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        Documentation
                        <ArrowUpRight className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{source.description}</p>
                  </li>
                ))}
                <li className="flex flex-col gap-1 py-4 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      OpenStreetMap (Nominatim, Photon)
                    </p>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Géocodage des lieux pour la recherche autour d&apos;une adresse et le module
                    Scout. Seul le texte de recherche est transmis, jamais votre identité.
                  </p>
                </li>
              </ul>
            </ContentSection>
          ) : null}

          <ContentSection
            id="ia"
            icon={Bot}
            title="Transparence sur l'assistance IA"
            description="Ce que fait l'analyse de CV, et ce qu'elle ne fait pas."
          >
            <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
              <p>
                L&apos;analyse de CV est une fonction facultative, déclenchée par vous. Votre CV et
                le texte de l&apos;offre sont envoyés au fournisseur d&apos;IA configuré par
                l&apos;établissement, qui renvoie une critique structurée : points forts appuyés sur
                le CV, écarts, mots-clés manquants et suggestions de reformulation.
              </p>
              <p>
                Le résultat est une aide à la décision. Aucune décision automatisée produisant des
                effets juridiques n&apos;est prise : vous restez libre de suivre ou non les
                conseils. Le fournisseur et le modèle sont fixés par configuration, jamais par un
                compte administrateur, et seuls les CV et offres transmis à cet effet sont traités.
              </p>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Le détail des données concernées et de leurs durées de conservation figure dans la{" "}
              <Link href="/privacy" className="text-primary hover:underline">
                politique de confidentialité
              </Link>
              .
            </p>
          </ContentSection>

          <ContentSection
            id="licences"
            icon={Scale}
            title="Licences du code et des données"
            description="Une licence pour le logiciel, une autre pour les contenus externes."
          >
            <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
              <p>
                Le code de {projectLabel} est distribué sous{" "}
                <a
                  href="https://www.gnu.org/licenses/agpl-3.0.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  GNU Affero General Public License v3.0
                </a>{" "}
                : il peut être audité, modifié et auto-hébergé.
              </p>
              <p>
                Les données d&apos;offres issues de jeux externes, par exemple ODWB / Le Forem,
                restent publiées sous leurs licences respectives, notamment{" "}
                <a
                  href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  CC BY-SA 4.0
                </a>
                . Les données cartographiques proviennent d&apos;OpenStreetMap, sous licence ODbL.
              </p>
            </div>
          </ContentSection>

          <ContentSection id="liens" icon={BadgeCheck} title="Liens utiles">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">Copyright {runtimeConfig.app.currentYear}</Badge>
                <span className="text-sm text-muted-foreground">
                  {runtimeConfig.brand.copyrightName}
                </span>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {sourceRootUrl ? (
                  <>
                    Le dépôt source est public :{" "}
                    <a
                      href={sourceRootUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {runtimeConfig.app.sourceLinkLabel}
                    </a>{" "}
                    ·{" "}
                    <a
                      href={sourceDocsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Documentation de l&apos;API
                    </a>
                    .
                  </>
                ) : (
                  <>Le dépôt source est référencé dans la configuration de l&apos;instance.</>
                )}{" "}
                La{" "}
                <Link href="/privacy" className="text-primary hover:underline">
                  politique de confidentialité
                </Link>{" "}
                détaille les traitements.
              </p>
            </div>
          </ContentSection>
        </div>

        <ContentRail
          title="Sur cette page"
          className="hidden self-start lg:sticky lg:top-24 lg:block"
        >
          <nav aria-label="Sommaire de la page À propos">
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <a href="#plateforme" className="text-muted-foreground hover:text-foreground">
                  Ce que fait la plateforme
                </a>
              </li>
              {jobSearchEnabled ? (
                <li>
                  <a href="#sources" className="text-muted-foreground hover:text-foreground">
                    Sources externes
                  </a>
                </li>
              ) : null}
              <li>
                <a href="#ia" className="text-muted-foreground hover:text-foreground">
                  Assistance IA
                </a>
              </li>
              <li>
                <a href="#licences" className="text-muted-foreground hover:text-foreground">
                  Licences
                </a>
              </li>
              <li>
                <a href="#liens" className="text-muted-foreground hover:text-foreground">
                  Liens utiles
                </a>
              </li>
            </ul>
          </nav>
          <Separator className="my-4" />
          <p className="text-xs leading-5 text-muted-foreground">
            Instance auto-hébergée. Le nom, les fonctionnalités et les contacts sont définis par
            l&apos;établissement qui l&apos;exploite.
          </p>
        </ContentRail>
      </div>
    </div>
  );
}
