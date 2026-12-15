import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  Cookie,
  Database,
  FileSearch,
  Lock,
  ScrollText,
  Scale,
  Server,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { runtimeConfig } from "@/config/runtime";
import { isCvAiConfigured } from "@/lib/server/cv/config";
import {
  ContentPageHeader,
  ContentRail,
  ContentSection,
} from "@/components/content/ContentPageLayout";
import { PrivacyConsentControls } from "@/components/consent/PrivacyConsentControls";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: `Confidentialité · ${runtimeConfig.app.name}`,
  description: `Quelles données ${runtimeConfig.app.name} traite, pourquoi, sur quelle base juridique et comment exercer vos droits (RGPD, Belgique).`,
};

type ProcessingRow = {
  category: string;
  purpose: string;
  basis: string;
  retention: string;
};

type BasisItem = { title: string; article: string; body: string };

function envInt(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readRetention() {
  return {
    passwordResetDays: envInt("PASSWORD_RESET_RETENTION_DAYS", 7),
    searchHistoryDays: envInt("SEARCH_HISTORY_RETENTION_DAYS", 365),
    dataExportDays: envInt("DATA_EXPORT_RETENTION_DAYS", 7),
    messageMonths: envInt("MESSAGE_RETENTION_MONTHS", 18),
    auditMonths: envInt("AUDIT_LOG_RETENTION_MONTHS", 24),
  };
}

const LEGAL_BASES: BasisItem[] = [
  {
    title: "Exécution du service demandé",
    article: "Art. 6.1.b) RGPD",
    body: "Créer et gérer votre compte, enregistrer vos candidatures, votre historique et vos préférences, fournir la messagerie et le suivi d'accompagnement. Ces traitements sont nécessaires pour vous rendre le service que vous demandez.",
  },
  {
    title: "Votre consentement",
    article: "Art. 6.1.a) RGPD",
    body: "Alertes email sur recherche enregistrée, mesure d'audience facultative et, le cas échéant, double authentification. Le consentement est recueilli par une action positive, horodaté pour les alertes, et peut être retiré à tout moment sans affecter les traitements déjà réalisés.",
  },
  {
    title: "Intérêt légitime",
    article: "Art. 6.1.f) RGPD",
    body: "Sécurité du service : limitation de débit, journalisation technique pseudonymisée, prévention des abus, coordination des entretiens via un flux calendrier réservé aux personnes autorisées. Nous appliquons la minimisation et vous pouvez vous y opposer.",
  },
  {
    title: "Obligation légale",
    article: "Art. 6.1.c) RGPD",
    body: "Conservation de certaines métadonnées lorsqu'une loi l'impose, gestion des demandes d'autorité, ou gel temporaire d'une suppression (legal hold) en cas de litige ou d'obligation de conservation.",
  },
];

const RIGHTS: Array<{ title: string; body: string }> = [
  {
    title: "Accès et copie",
    body: "Obtenir une copie de vos données et les informations sur leur traitement. Depuis Mon compte, vous pouvez générer un export JSON de vos données.",
  },
  {
    title: "Rectification",
    body: "Corriger des données inexactes ou incomplètes depuis votre profil ou en nous contactant.",
  },
  {
    title: "Effacement",
    body: "Demander la suppression de votre compte et de vos données, sous réserve d'obligations légales de conservation. La demande peut nécessiter une revue avant traitement effectif.",
  },
  {
    title: "Limitation et opposition",
    body: "Demander la limitation d'un traitement, ou vous opposer à un traitement fondé sur l'intérêt légitime.",
  },
  {
    title: "Portabilité",
    body: "Récupérer les données que vous avez fournies dans un format structuré et lisible par machine, lorsque ce droit s'applique.",
  },
  {
    title: "Retrait du consentement",
    body: "Retirer à tout moment votre consentement à la mesure d'audience ou aux alertes email, sans justification.",
  },
  {
    title: "Décision automatisée",
    body: "L'analyse de CV assistée par IA est une aide à la décision. Aucune décision entièrement automatisée produisant des effets juridiques n'est prise à votre sujet (art. 22 RGPD).",
  },
];

const APD_URL = "https://www.autoriteprotectiondonnees.be";
const APD_ADDRESS = "Rue de la Presse 35, 1000 Bruxelles";

export default function PrivacyPage() {
  const { controllerName, contactEmail, sourceUrl, lastUpdatedLabel } = runtimeConfig.privacy;
  const projectLabel = runtimeConfig.app.name;
  const providerName = runtimeConfig.analytics.providerName;
  const analyticsEnabled = runtimeConfig.analytics.enabled;
  const jobSearchEnabled = runtimeConfig.features.jobSearch;
  const cvAiEnabled = isCvAiConfigured();
  const passwordResetEnabled = runtimeConfig.auth.passwordResetEnabled;

  const sourceRootUrl = sourceUrl.replace(/\/+$/, "");
  const isGitHubSourceRoot = /^https:\/\/github\.com\/[^/]+\/[^/]+$/i.test(sourceRootUrl);
  const docsUrl = isGitHubSourceRoot ? `${sourceRootUrl}/blob/main/DOCAPI.md` : sourceRootUrl;
  const complianceUrl = isGitHubSourceRoot
    ? `${sourceRootUrl}/blob/main/COMPLIANCE.md`
    : sourceRootUrl;

  const retention = readRetention();

  const processingRows: ProcessingRow[] = [
    {
      category: "Compte et authentification",
      purpose:
        "Adresse email, nom, prénom, rôle, hash du mot de passe et sessions nécessaires à la connexion.",
      basis: "Exécution du contrat (6.1.b)",
      retention: "Tant que le compte est actif ; sessions : 7 jours avec renouvellement glissant.",
    },
    {
      category: "Sécurité du compte",
      purpose:
        "Double authentification, passkeys, appareils connectés et journaux de connexion pseudonymisés.",
      basis: "Consentement (2FA) et intérêt légitime (journaux)",
      retention: "Tant que le compte est actif ; journaux : voir ci-dessous.",
    },
    {
      category: "Profil et préférences",
      purpose:
        "Objectif de recherche (stage ou emploi), mode de recherche, thème et préférences d'interface.",
      basis: "Exécution du contrat (6.1.b)",
      retention: "Tant que le compte est actif ; préférences locales jusqu'à effacement.",
    },
    {
      category: "Candidatures et suivi",
      purpose:
        "Statuts, notes, preuves, dates d'entretien et relances, visibles selon vos droits (bénéficiaire, coach).",
      basis: "Exécution du contrat (6.1.b)",
      retention: "Tant que le compte est actif.",
    },
    {
      category: "CV",
      purpose:
        "Jusqu'à cinq CV, stockés pour vous permettre de postuler. Un CV peut contenir des données que vous choisissez d'y inclure : n'y ajoutez pas de données sensibles non nécessaires.",
      basis: "Exécution du contrat (6.1.b)",
      retention: "Jusqu'à suppression du CV ou du compte.",
    },
    {
      category: "Conseils CV (IA)",
      purpose:
        "Lorsque la fonction est activée, votre CV et le texte de l'offre sont transmis au fournisseur d'IA configuré pour produire une critique.",
      basis: "Exécution du contrat, fonction facultative",
      retention: "Résultat mis en cache ; supprimé avec le CV ou le compte.",
    },
    {
      category: "Messagerie",
      purpose: "Canaux de cohorte et messages privés, avec notifications en temps réel.",
      basis: "Exécution du contrat (6.1.b)",
      retention: `Contenu effacé après ${retention.messageMonths} mois d'inactivité de la conversation.`,
    },
    {
      category: "Alertes email",
      purpose:
        "Adresse email, critères de recherche et horodatage du consentement, pour un email quotidien au plus.",
      basis: "Consentement horodaté (6.1.a)",
      retention: "Jusqu'à désinscription ou suppression de l'alerte.",
    },
    {
      category: "Historique de recherche",
      purpose: "Requêtes enregistrées pour retrouver et partager vos recherches.",
      basis: "Intérêt légitime et exécution (6.1.f / 6.1.b)",
      retention: `Purgé au-delà de ${retention.searchHistoryDays} jours.`,
    },
    {
      category: "Clés API",
      purpose:
        "Pour les comptes coach et admin : hash de la clé, nom, dates de création, d'expiration et de dernière utilisation.",
      basis: "Exécution du contrat et intérêt légitime",
      retention: "Jusqu'à révocation ou expiration.",
    },
    {
      category: "Journaux d'audit et opérationnels",
      purpose:
        "Traçabilité des actions sensibles et diagnostic, avec identifiants pseudonymisés par HMAC.",
      basis: "Intérêt légitime et obligation légale",
      retention: `Conservés jusqu'à ${retention.auditMonths} mois, puis purgés ; anonymisés à la suppression du compte, sauf legal hold.`,
    },
    {
      category: "Demandes RGPD, exports et legal holds",
      purpose:
        "Suivi des demandes d'export, de suppression et de divulgation, avec métadonnées minimales.",
      basis: "Obligation légale (6.1.c)",
      retention: `Durée de traitement ; exports temporaires supprimés après ${retention.dataExportDays} jours.`,
    },
    {
      category: "Mesure d'audience",
      purpose: `Statistiques de fréquentation anonymes via ${providerName}, uniquement si vous acceptez.`,
      basis: "Consentement (6.1.a)",
      retention: "Selon la configuration du fournisseur ; aucune fonctionnalité n'en dépend.",
    },
    {
      category: "Stockage local du navigateur",
      purpose: "Thème, préférences d'interface et choix de consentement, enregistrés localement.",
      basis: "Nécessaire au fonctionnement",
      retention: "Jusqu'à effacement manuel ou depuis l'application.",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 animate-in fade-in duration-500">
      <ContentPageHeader
        badges={[
          { label: "RGPD", variant: "outline" },
          { label: "Belgique · APD/GBA", variant: "secondary" },
        ]}
        title="Confidentialité"
        description={`Cette page explique quelles données ${projectLabel} traite, dans quel but, sur quelle base juridique, combien de temps et comment exercer vos droits, conformément au RGPD et au droit belge.`}
        meta={[
          { label: "Responsable du traitement", value: controllerName || projectLabel },
          {
            label: "Contact protection des données",
            value: contactEmail ? (
              <a className="text-primary hover:underline" href={`mailto:${contactEmail}`}>
                {contactEmail}
              </a>
            ) : (
              "Via le responsable du traitement"
            ),
          },
          { label: "Dernière mise à jour", value: lastUpdatedLabel || "Non communiquée" },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-8">
          <ContentSection
            id="cadre"
            icon={Scale}
            title="Cadre général"
            description="Qui traite vos données, et dans quel cadre juridique."
          >
            <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
              <p>
                {projectLabel} est un projet gratuit et open source, distribué sous licence GNU
                Affero General Public License v3.0. L&apos;application permet de rechercher des
                offres, de suivre des candidatures et, avec un compte, d&apos;enregistrer ces
                données dans votre espace personnel.
              </p>
              <p>
                Ce traitement relève du Règlement général sur la protection des données (RGPD) et de
                la loi belge du 30 juillet 2018 relative à la protection des personnes physiques à
                l&apos;égard des traitements de données à caractère personnel. La supervision est
                assurée par l&apos;Autorité de protection des données (APD/GBA).
              </p>
              <dl className="grid gap-x-8 gap-y-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Responsable du traitement</dt>
                  <dd className="font-medium text-foreground">{controllerName || projectLabel}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Contact</dt>
                  <dd className="font-medium text-foreground">
                    {contactEmail ? (
                      <a className="text-primary hover:underline" href={`mailto:${contactEmail}`}>
                        {contactEmail}
                      </a>
                    ) : (
                      "Via le responsable du traitement"
                    )}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Code source</dt>
                  <dd className="font-medium break-all text-foreground">
                    {sourceUrl ? (
                      <a
                        className="text-primary hover:underline"
                        href={sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {sourceUrl}
                      </a>
                    ) : (
                      "Référencé dans la configuration de l'instance"
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </ContentSection>

          <ContentSection
            id="donnees"
            icon={Database}
            title="Données traitées, finalités et durées"
            description="Un tableau de correspondance entre chaque traitement, sa base légale et sa durée de conservation."
          >
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-[30%] whitespace-normal px-4 py-3">
                      Traitement
                    </TableHead>
                    <TableHead className="w-[24%] whitespace-normal px-4 py-3">
                      Base légale
                    </TableHead>
                    <TableHead className="whitespace-normal px-4 py-3">Conservation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {processingRows.map((row) => (
                    <TableRow key={row.category} className="align-top hover:bg-transparent">
                      <TableCell className="whitespace-normal px-4 py-3">
                        <p className="text-sm font-semibold text-foreground">{row.category}</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {row.purpose}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-normal px-4 py-3 text-sm text-muted-foreground">
                        {row.basis}
                      </TableCell>
                      <TableCell className="whitespace-normal px-4 py-3 text-sm leading-6 text-muted-foreground">
                        {row.retention}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="flex flex-col divide-y divide-border/70 md:hidden">
              {processingRows.map((row) => (
                <li key={row.category} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-foreground">{row.category}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{row.purpose}</p>
                  <dl className="flex flex-col gap-1 text-xs">
                    <div className="flex gap-1.5">
                      <dt className="shrink-0 text-muted-foreground">Base légale :</dt>
                      <dd className="text-foreground">{row.basis}</dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt className="shrink-0 text-muted-foreground">Conservation :</dt>
                      <dd className="text-foreground">{row.retention}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Les durées sont des maximums. Les purges sont automatisées et respectent les legal
              holds actifs. Les valeurs exactes suivent la configuration de l&apos;instance.
            </p>
          </ContentSection>

          <ContentSection
            id="bases"
            icon={ScrollText}
            title="Finalités et bases juridiques"
            description="Chaque traitement repose sur l'une des bases prévues à l'article 6 du RGPD."
          >
            <ul className="flex flex-col divide-y divide-border/70">
              {LEGAL_BASES.map((item) => (
                <li key={item.title} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {item.article}
                    </Badge>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{item.body}</p>
                </li>
              ))}
            </ul>
          </ContentSection>

          <ContentSection
            id="destinataires"
            icon={Server}
            title="Destinataires et sous-traitants"
            description="Qui peut accéder aux données, et sous quelles conditions."
          >
            <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
              <p>
                Vos données ne sont jamais vendues. Elles sont accessibles, dans la limite du
                nécessaire, au responsable du traitement et aux personnes autorisées au sein de la
                plateforme : le suivi de cohorte peut donner aux coachs un accès aux données de
                suivi des bénéficiaires qu&apos;ils accompagnent.
              </p>
              <p>
                Des prestataires techniques interviennent comme sous-traitants, sur instruction et
                pour le compte du responsable du traitement :
              </p>
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {[
                {
                  title: "Hébergement et base de données",
                  body: "L'établissement qui exploite l'instance choisit son hébergeur et sa base PostgreSQL. Les administrateurs techniques peuvent accéder aux données pour l'exploitation et la maintenance.",
                },
                ...(passwordResetEnabled
                  ? [
                      {
                        title: "Envoi d'emails (Resend)",
                        body: "Adresse email, contenu du message et identifiant technique, pour les emails de réinitialisation et les alertes.",
                      },
                    ]
                  : []),
                ...(cvAiEnabled
                  ? [
                      {
                        title: "Fournisseur d'IA (conseils CV)",
                        body: "Le CV et le texte de l'offre sont transmis au fournisseur configuré, uniquement lorsque vous lancez une analyse. Aucune autre donnée n'est transmise.",
                      },
                    ]
                  : []),
                ...(analyticsEnabled
                  ? [
                      {
                        title: `Mesure d'audience (${providerName})`,
                        body: "Statistiques anonymes de navigation, chargées uniquement après votre consentement.",
                      },
                    ]
                  : []),
                ...(jobSearchEnabled
                  ? [
                      {
                        title: "Sources d'offres et de géocodage",
                        body: "ODWB / Le Forem, Adzuna et OpenStreetMap (Nominatim, Photon) reçoivent des requêtes de recherche ou de géocodage, sans votre identité.",
                      },
                    ]
                  : []),
              ].map((item) => (
                <li key={item.title} className="rounded-xl border bg-card p-4 shadow-none">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-start gap-3 rounded-xl border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
              <Server className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                Si un prestataire traite des données hors de l&apos;Espace économique européen, le
                transfert est encadré par les garanties prévues par le RGPD (clauses contractuelles
                types ou décision d&apos;adéquation). Si vous abonnez vous-même un agenda tiers
                (Google Calendar, Outlook, Apple Calendar), ce service traite le flux selon ses
                propres conditions.
              </p>
            </div>
          </ContentSection>

          <ContentSection
            id="droits"
            icon={UserCheck}
            title="Vos droits"
            description="Vous pouvez les exercer à tout moment, gratuitement."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {RIGHTS.map((right) => (
                <div key={right.title} className="rounded-xl border bg-card p-4 shadow-none">
                  <p className="text-sm font-semibold text-foreground">{right.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{right.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 text-sm leading-6 text-muted-foreground">
              <p>
                Pour exercer vos droits, écrivez à{" "}
                {contactEmail ? (
                  <a className="text-primary hover:underline" href={`mailto:${contactEmail}`}>
                    {contactEmail}
                  </a>
                ) : (
                  "l'adresse de contact du responsable du traitement"
                )}
                . Une pièce permettant de vérifier votre identité peut être demandée en cas de doute
                raisonnable.
              </p>
              <p>
                Vous avez aussi le droit d&apos;introduire une réclamation auprès de l&apos;Autorité
                de protection des données belge :{" "}
                <a
                  className="text-primary hover:underline"
                  href={APD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  autoriteprotectiondonnees.be
                </a>{" "}
                ({APD_ADDRESS}).
              </p>
            </div>
          </ContentSection>

          {analyticsEnabled ? (
            <ContentSection
              id="statistiques"
              icon={Cookie}
              title="Cookies et mesure d'audience"
              description="Ce que nous enregistrons, et comment changer d'avis."
            >
              <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
                <p>
                  La plateforme utilise un cookie de session strictement nécessaire, émis en
                  httpOnly, pour vous garder connecté. Les préférences d&apos;interface et votre
                  choix de consentement sont enregistrés localement dans votre navigateur, jamais
                  transmis à un tiers.
                </p>
                <p>
                  La mesure d&apos;audience via {providerName} est facultative et anonyme. Elle
                  n&apos;est chargée qu&apos;après votre acceptation et ne conditionne aucune
                  fonctionnalité. Vous pouvez modifier votre choix à tout moment.
                </p>
              </div>
              <div className="mt-4">
                <PrivacyConsentControls />
              </div>
            </ContentSection>
          ) : null}

          {cvAiEnabled ? (
            <ContentSection
              id="ia"
              icon={Bot}
              title="Assistance par intelligence artificielle"
              description="Transparence sur l'analyse de CV et vos garanties."
            >
              <div className="flex flex-col gap-4 text-base leading-7 text-muted-foreground">
                <p>
                  Conformément au règlement européen sur l&apos;intelligence artificielle (AI Act),
                  vous êtes informé que la fonction d&apos;analyse de CV repose sur un système
                  d&apos;IA. Elle est déclenchée par vous et reste facultative.
                </p>
                <p>
                  Le système reçoit votre CV et le texte de l&apos;offre, et renvoie une critique
                  structurée. Il ne prend aucune décision à votre place et ne produit pas
                  d&apos;effet juridique : vous choisissez librement de suivre les suggestions.
                  Seuls les contenus nécessaires sont transmis au fournisseur configuré par
                  l&apos;établissement.
                </p>
              </div>
            </ContentSection>
          ) : null}

          <ContentSection
            id="securite"
            icon={Lock}
            title="Sécurité"
            description="Les mesures en place pour protéger les données."
          >
            <ul className="grid gap-3 text-sm leading-6 text-muted-foreground sm:grid-cols-2">
              {[
                "Sessions à durée limitée, renouvellement glissant et révocation à la réinitialisation.",
                "Double authentification pour les rôles coach et admin.",
                "Limitation de débit sur les endpoints sensibles et vérification d'origine (CSRF).",
                "Journalisation pseudonymisée par HMAC : aucun identifiant utilisateur en clair.",
                "Politique de sécurité du contenu (CSP) par requête, avec nonce et strict-dynamic.",
                "Échappement du contenu des messages côté serveur (prévention XSS).",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </ContentSection>

          <ContentSection
            id="transparence"
            icon={FileSearch}
            title="Transparence technique"
            description="Le projet est auditable et auto-hébergeable."
          >
            <Alert>
              <Database className="size-4" aria-hidden="true" />
              <AlertTitle>Code et documentation ouverts</AlertTitle>
              <AlertDescription className="flex flex-col gap-2 text-sm leading-6">
                <p>
                  {projectLabel} est open source : le traitement peut être audité, adapté ou
                  auto-hébergé pour garder un contrôle complet.
                </p>
                <p>
                  La documentation de l&apos;API externe est dans{" "}
                  <a
                    className="text-primary hover:underline"
                    href={docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    DOCAPI.md
                  </a>
                  . Les détails d&apos;export, de suppression, de legal hold et de purge sont dans{" "}
                  <a
                    className="text-primary hover:underline"
                    href={complianceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    COMPLIANCE.md
                  </a>
                  .
                </p>
              </AlertDescription>
            </Alert>
          </ContentSection>

          <ContentSection id="maj" icon={ScrollText} title="Mise à jour">
            <p className="text-base leading-7 text-muted-foreground">
              Dernière mise à jour : {lastUpdatedLabel || "non communiquée"}. Cette page peut être
              adaptée si les fonctionnalités, les traitements ou les obligations légales applicables
              évoluent. La version en vigueur est celle publiée sur cette page.
            </p>
          </ContentSection>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <ContentRail title="Sommaire">
            <nav aria-label="Sommaire de la page Confidentialité">
              <ul className="flex flex-col gap-2 text-sm">
                {[
                  ["cadre", "Cadre général"],
                  ["donnees", "Données traitées"],
                  ["bases", "Bases juridiques"],
                  ["destinataires", "Destinataires"],
                  ["droits", "Vos droits"],
                  ...(analyticsEnabled ? [["statistiques", "Cookies et audience"]] : []),
                  ...(cvAiEnabled ? [["ia", "Assistance IA"]] : []),
                  ["securite", "Sécurité"],
                  ["transparence", "Transparence technique"],
                  ["maj", "Mise à jour"],
                ].map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="text-muted-foreground hover:text-foreground">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <Separator className="my-4" />
            <p className="text-xs leading-5 text-muted-foreground">
              Une question sur vos données ?{" "}
              {contactEmail ? (
                <a className="text-primary hover:underline" href={`mailto:${contactEmail}`}>
                  Contactez le responsable
                </a>
              ) : (
                <Link className="text-primary hover:underline" href="/about">
                  En savoir plus sur le projet
                </Link>
              )}
              .
            </p>
          </ContentRail>

          {analyticsEnabled ? (
            <ContentRail title="Mesure d'audience">
              <p className="text-xs leading-5 text-muted-foreground">
                {providerName} est facultatif et anonyme. Modifiez votre choix dans la section
                «&nbsp;Cookies et mesure d&apos;audience&nbsp;», à tout moment.
              </p>
              <a
                href="#statistiques"
                className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
              >
                Aller au choix
              </a>
            </ContentRail>
          ) : null}
        </div>
      </div>
    </div>
  );
}
