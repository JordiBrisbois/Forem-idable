import type { CountEntry, DailyPoint } from "@/lib/stats/types";

const numberFormatter = new Intl.NumberFormat("fr-BE");

export function formatStatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return numberFormatter.format(value);
}

export function formatStatPercent(part: number, total: number | null | undefined): string {
  if (!total || total <= 0) return "—";
  return `${((part / total) * 100).toFixed(1).replace(".", ",")} %`;
}

/**
 * Sorted, bounded view of a `Record<label, count>`.
 *
 * The database already stores the biggest groups, but the cutoff is applied here
 * so every chart shares the same rule instead of each picking its own limit.
 */
export function topEntries(record: Record<string, number>, limit = 8): CountEntry[] {
  return Object.entries(record)
    .map(([key, count]) => ({ key, count }))
    .filter((entry) => entry.key.trim().length > 0 && entry.count > 0)
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key, "fr"))
    .slice(0, limit);
}

/** Turns a record into the `{ name, value }` shape Recharts expects. */
export function toChartData(
  record: Record<string, number>,
  limit = 8
): Array<{ name: string; value: number }> {
  return topEntries(record, limit).map((entry) => ({
    name: entry.key,
    value: entry.count,
  }));
}

export function formatDayShort(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat("fr-BE", { day: "2-digit", month: "short" }).format(date);
}

export function formatDayLong(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat("fr-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Keeps the last `days` points and guarantees the trend line has data. */
export function lastDays(history: DailyPoint[], days: number): DailyPoint[] {
  return history.slice(Math.max(0, history.length - days));
}

/** Total of a daily series, used for the "N offres sur la période" caption. */
export function sumPublished(history: DailyPoint[]): number {
  return history.reduce((total, point) => total + point.publishedOffers, 0);
}

export function capitalizeLabel(value: string): string {
  return value.length === 0 ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

const LANGUAGE_LABELS: Record<string, string> = {
  francais: "Français",
  neerlandais: "Néerlandais",
  anglais: "Anglais",
  allemand: "Allemand",
  espagnol: "Espagnol",
  italien: "Italien",
  luxembourgeois: "Luxembourgeois",
  portugais: "Portugais",
  polonais: "Polonais",
  roumain: "Roumain",
  arabe: "Arabe",
  turc: "Turc",
  russe: "Russe",
  chinois: "Chinois",
};

/** Language keys are accent-stripped at sync time; restore a readable label. */
export function formatLanguageLabel(value: string): string {
  return LANGUAGE_LABELS[value] ?? capitalizeLabel(value);
}

/**
 * Sector keys are accent- and case-stripped at sync time (and merged in the
 * stats query), so "activites liees a l'emploi" reaches the page without its
 * accents. The dataset sectors follow the Belgian/French activity nomenclature,
 * a closed list, so a dictionary restores a proper label instead of showing the
 * storage key. Unknown labels fall back to a simple sentence-case.
 */
const SECTOR_LABELS = [
  "Activités liées à l'emploi",
  "Activités des agences d'intérim",
  "Construction de bâtiments",
  "Promotion immobilière",
  "Industries alimentaires",
  "Installation de machines et d'équipements",
  "Autres activités spécialisées",
  "Autres industries manufacturières",
  "Transports terrestres et transport par conduits",
  "Autres services personnels",
  // NAF divisions (2 digits) most frequently seen in the Forem mirror.
  "Culture et production animale, chasse et services annexes",
  "Sylviculture et exploitation forestière",
  "Pêche et aquaculture",
  "Extraction de houille et de lignite",
  "Extraction d'hydrocarbures",
  "Extraction de minerais métalliques",
  "Autres industries extractives",
  "Services de soutien aux industries extractives",
  "Fabrication de boissons",
  "Fabrication de produits à base de tabac",
  "Fabrication de textiles",
  "Industrie de l'habillement",
  "Industrie du cuir et de la chaussure",
  "Travail du bois et fabrication d'articles en bois et en liège",
  "Industrie du papier et du carton",
  "Imprimerie et reproduction d'enregistrements",
  "Cokéfaction et raffinage",
  "Industrie chimique",
  "Industrie pharmaceutique",
  "Fabrication de produits en caoutchouc et en plastique",
  "Fabrication d'autres produits minéraux non métalliques",
  "Métallurgie",
  "Fabrication de produits métalliques",
  "Fabrication de produits informatiques, électroniques et optiques",
  "Fabrication d'équipements électriques",
  "Fabrication de machines et équipements",
  "Industrie automobile",
  "Fabrication d'autres matériels de transport",
  "Fabrication de meubles",
  "Réparation et installation de machines et d'équipements",
  "Production et distribution d'électricité, de gaz, de vapeur et d'air conditionné",
  "Captage, traitement et distribution d'eau",
  "Collecte et traitement des eaux usées",
  "Collecte, traitement et élimination des déchets ; récupération",
  "Dépollution et autres services de gestion des déchets",
  "Génie civil",
  "Travaux de construction spécialisés",
  "Commerce et réparation d'automobiles et de motocycles",
  "Commerce de gros",
  "Commerce de détail",
  "Transports par eau",
  "Transports aériens",
  "Entreposage et services auxiliaires des transports",
  "Activités de poste et de courrier",
  "Hébergement",
  "Restauration",
  "Édition",
  "Production de films cinématographiques, de vidéo et de programmes de télévision",
  "Programmation et diffusion",
  "Télécommunications",
  "Programmation, conseil et autres activités informatiques",
  "Services d'information",
  "Activités des services financiers",
  "Assurance",
  "Activités auxiliaires de services financiers et d'assurance",
  "Activités immobilières",
  "Activités juridiques et comptables",
  "Activités des sièges sociaux ; conseil de gestion",
  "Activités d'architecture et d'ingénierie",
  "Recherche-développement scientifique",
  "Publicité et études de marché",
  "Activités vétérinaires",
  "Activités de location et location-bail",
  "Activités des agences de voyage, voyagistes, services de réservation",
  "Enquêtes et sécurité",
  "Services relatifs aux bâtiments et aménagement paysager",
  "Activités administratives et autres activités de soutien aux entreprises",
  "Administration publique et défense ; sécurité sociale obligatoire",
  "Enseignement",
  "Activités pour la santé humaine",
  "Hébergement médico-social et social",
  "Action sociale sans hébergement",
  "Activités créatives, artistiques et de spectacle",
  "Bibliothèques, archives, musées et autres activités culturelles",
  "Organisation de jeux de hasard et d'argent",
  "Activités sportives, récréatives et de loisirs",
  "Activités des organisations associatives",
  "Réparation d'ordinateurs et de biens personnels et domestiques",
  "Activités des ménages en tant qu'employeurs de personnel domestique",
  "Activités des organisations et organismes extraterritoriaux",
] as const;

/** Same transformation the sync applies before storing a sector key. */
function normalizeSectorKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const SECTOR_LABEL_BY_KEY = new Map(
  SECTOR_LABELS.map((label) => [normalizeSectorKey(label), label])
);

/** Restores a readable, accented sector label from its stored key. */
export function formatSectorLabel(value: string): string {
  const key = normalizeSectorKey(value);
  const known = SECTOR_LABEL_BY_KEY.get(key);
  if (known) return known;
  return capitalizeLabel(value.replace(/\s+/g, " ").trim());
}