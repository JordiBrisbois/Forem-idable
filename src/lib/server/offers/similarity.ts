/**
 * Relevance model for "similar offers".
 *
 * Deliberately simple and explainable: tokens from the title and the métier,
 * shared sectors, same province and same contract. No personalization, no
 * machine learning, no hidden embeddings. Every weight is visible below so the
 * behaviour can be discussed and tested.
 */

const STOPWORDS = new Set([
  "les",
  "des",
  "une",
  "aux",
  "pour",
  "avec",
  "dans",
  "sur",
  "par",
  "est",
  "son",
  "ses",
  "sur",
  "h",
  "f",
  "x",
  "hf",
  "hfx",
  "fh",
  "homme",
  "femme",
  // Generic job words: on their own they say nothing about the family. Without
  // this, "Spécialiste Curage" matched "Consolidation specialist".
  "specialiste",
  "specialist",
  "technicien",
  "technicienne",
  "agent",
  "employe",
  "ouvrier",
  "ouvriere",
  "personnel",
  "service",
  "services",
  "responsable",
  "commis",
  "chef",
  "aide",
  "assistant",
  "assistante",
  "gestionnaire",
  "charge",
  "chargee",
]);

export interface SimilarityOffer {
  title: string;
  metier: string | null;
  sectors: string[];
  region: string | null;
  contractType: string;
  postalCodes: string[];
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Tokens of a title or métier. A six-character stem makes "cuisinier" and
 * "cuisine" meet, which a strict equality would miss.
 */
export function titleTokens(value: string | null | undefined): string[] {
  if (!value) return [];

  return normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4 && !STOPWORDS.has(token))
    .map((token) => token.slice(0, 6));
}

/** Share of the smaller token set found in the other one (0 → 1). */
export function tokenContainment(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;

  const setB = new Set(b);
  const shared = new Set(a.filter((token) => setB.has(token))).size;
  return shared / Math.min(a.length, b.length);
}

function province(region: string | null): string | null {
  const segment = region?.split(",")[1]?.trim();
  return segment ? segment : null;
}

function postalPrefixes(codes: string[]): Set<string> {
  return new Set(
    codes
      .map((code) => code.trim().slice(0, 2))
      .filter((prefix) => prefix.length === 2)
  );
}

const TITLE_WEIGHT = 10;
const METIER_WEIGHT = 6;
const EXACT_METIER_BONUS = 6;
const SECTOR_WEIGHT = 2;
const PROVINCE_BONUS = 2;
const CONTRACT_BONUS = 1;
const POSTAL_BONUS = 2;
/** Below this, the offer is not a suggestion at all. */
const MIN_RELEVANCE = 0.3;

/**
 * Score a candidate against the source offer, or `null` when the two are not
 * actually related. A single shared sector is not enough: sectors like
 * "activités liées à l'emploi" cover thousands of unrelated offers.
 */
export function similarityScore(
  target: SimilarityOffer,
  candidate: SimilarityOffer
): number | null {
  const targetTitle = titleTokens(target.title);
  const candidateTitle = titleTokens(candidate.title);
  const titleSim = tokenContainment(targetTitle, candidateTitle);

  const targetMetier = titleTokens(target.metier);
  const candidateMetier = titleTokens(candidate.metier);
  const metierSim = tokenContainment(targetMetier, candidateMetier);
  const exactMetier = Boolean(target.metier && target.metier === candidate.metier);

  const sectorOverlap = target.sectors.filter((sector) =>
    candidate.sectors.includes(sector)
  ).length;

  const sameProvince = Boolean(province(target.region) === province(candidate.region));
  const sameContract = target.contractType === candidate.contractType;
  const samePostal = [...postalPrefixes(target.postalCodes)].some((prefix) =>
    postalPrefixes(candidate.postalCodes).has(prefix)
  );

  const sharedTitleTokens = new Set(
    targetTitle.filter((token) => candidateTitle.includes(token))
  ).size;

  // A one-word title carries little context ("Cuisinier"): require the métier or
  // a second signal, otherwise "Monteur de cuisines" looks like a cook.
  const singleTokenTarget = targetTitle.length === 1;
  const strongEvidence =
    metierSim >= 0.5 || exactMetier || sectorOverlap >= 2 || sharedTitleTokens >= 2;
  if (singleTokenTarget && !strongEvidence) return null;

  const relevance = Math.max(
    titleSim,
    metierSim,
    exactMetier ? 1 : 0,
    sectorOverlap >= 2 ? 0.4 : 0
  );
  if (relevance < MIN_RELEVANCE) return null;

  return (
    titleSim * TITLE_WEIGHT +
    metierSim * METIER_WEIGHT +
    (exactMetier ? EXACT_METIER_BONUS : 0) +
    Math.min(sectorOverlap, 3) * SECTOR_WEIGHT +
    (sameProvince ? PROVINCE_BONUS : 0) +
    (sameContract ? CONTRACT_BONUS : 0) +
    (samePostal ? POSTAL_BONUS : 0)
  );
}
