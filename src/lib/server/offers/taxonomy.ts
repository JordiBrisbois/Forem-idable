import { normalizeSearchText } from "./text";

/**
 * Job-family lexicon used to widen a keyword search.
 *
 * The mirror only stores the title, employer, `metier`, contract and places, so
 * "informatique" used to miss every offer titled "Technicien réseau" or
 * "Data analyst". A family maps a broad query term to the job titles and tools
 * that belong to it; a role concept does the same for a narrower query.
 *
 * Terms are deliberately job-specific: bare words such as "support" or
 * "technicien" would match sales or maintenance roles, so they are kept only in
 * qualified forms ("support informatique", "technicien réseau").
 */
export interface JobConcept {
  id: string;
  label: string;
  /** Query words that activate the concept. */
  triggers: string[];
  /** Terms searched in the offer haystack once the concept is active. */
  terms: string[];
  /** Other concepts whose terms are included (an umbrella family). */
  includes?: string[];
}

export const JOB_FAMILIES: JobConcept[] = [
  {
    id: "informatique",
    label: "Informatique et numérique",
    triggers: ["informatique", "informaticien", "informaticienne", "numerique", "digital", "it"],
    terms: [
      "informatique",
      "informaticien",
      "informaticienne",
      "developpeur",
      "software",
      "frontend",
      "front-end",
      "backend",
      "back-end",
      "fullstack",
      "full-stack",
      "microservices",
      "data",
      "data analyst",
      "data scientist",
      "business intelligence",
      "etl",
      "big data",
      "machine learning",
      "intelligence artificielle",
      "ia",
      "reseau",
      "reseaux",
      "network",
      "systeme d'information",
      "sysadmin",
      "administrateur systeme",
      "administrateur reseau",
      "technicien informatique",
      "technicien reseau",
      "helpdesk",
      "support informatique",
      "hotline",
      "cybersecurite",
      "cyber",
      "securite informatique",
      "soc",
      "pentest",
      "rssi",
      "cloud",
      "devops",
      "sre",
      "virtualisation",
      "kubernetes",
      "docker",
      "aws",
      "azure",
      "qa",
      "testeur",
      "testing",
      "erp",
      "sap",
      "crm",
      "salesforce",
      "odoo",
      "sql",
      "java",
      "python",
      "javascript",
      "typescript",
      "react",
      "angular",
      "vue",
      "node",
      "php",
      "csharp",
      "c#",
      "dotnet",
      ".net",
      "linux",
      "windows server",
      "informatique industrielle",
      "iot",
      "robotique",
      "geomatique",
      "sig",
      "gis",
      "webmaster",
      "integrateur",
    ],
  },
  {
    id: "construction",
    label: "Construction et bâtiment",
    triggers: ["construction", "batiment", "chantier", "maconnerie", "gros oeuvre", "genie civil"],
    terms: [
      "macon",
      "coffreur",
      "ferrailleur",
      "conducteur de travaux",
      "chef de chantier",
      "grutier",
      "coffrage",
      "beton",
      "paveur",
      "charpentier",
      "couvreur",
      "plombier",
      "electricien",
      "peintre",
      "carreleur",
      "isolation",
      "menuisier",
      "terrassier",
      "genie civil",
      "architecte",
      "dessinateur",
      "geometre",
      "briqueteur",
      "finisseur",
    ],
  },
  {
    id: "logistique",
    label: "Logistique et transport",
    triggers: ["logistique", "transport", "entrepot", "supply chain", "magasinage"],
    terms: [
      "cariste",
      "preparateur de commandes",
      "magasinier",
      "chauffeur",
      "livreur",
      "logisticien",
      "gestionnaire de stock",
      "receptionnaire",
      "expedition",
      "transit",
      "douane",
      "planificateur",
      "supply chain",
      "manutentionnaire",
      "agent de quai",
      "conducteur de poids lourd",
      "affreteur",
    ],
  },
  {
    id: "sante",
    label: "Santé et soins",
    triggers: ["sante", "soins", "medical", "hopital", "clinique", "paramedical"],
    terms: [
      "infirmier",
      "infirmiere",
      "aide soignant",
      "aide-soignant",
      "medecin",
      "kinesitherapeute",
      "pharmacien",
      "assistant medical",
      "secretaire medical",
      "sage femme",
      "ergotherapeute",
      "psychologue",
      "dieteticien",
      "optometriste",
      "dentiste",
      "veterinaire",
      "soignant",
      "garde malade",
    ],
  },
  {
    id: "vente",
    label: "Vente et commerce",
    triggers: ["vente", "commerce", "commercial", "retail", "boutique"],
    terms: [
      "vendeur",
      "vendeuse",
      "commercial",
      "commerciale",
      "conseiller de vente",
      "caissier",
      "hote de caisse",
      "responsable de magasin",
      "chef de rayon",
      "merchandiser",
      "acheteur",
      "business developer",
      "account manager",
      "technico-commercial",
      "responsable commercial",
    ],
  },
  {
    id: "hotellerie",
    label: "Hôtellerie et restauration",
    triggers: ["hotellerie", "restauration", "hotel", "cuisine", "restaurant"],
    terms: [
      "cuisinier",
      "chef de cuisine",
      "commis",
      "serveur",
      "serveuse",
      "barman",
      "receptionniste",
      "gouvernante",
      "femme de chambre",
      "plongeur",
      "pizzaiolo",
      "boulanger",
      "patissier",
      "boucher",
      "sommelier",
      "employe d'hotel",
    ],
  },
  {
    id: "comptabilite",
    label: "Comptabilité et finance",
    triggers: ["comptabilite", "finance", "comptable", "audit", "fiscalite", "banque"],
    terms: [
      "comptable",
      "aide comptable",
      "gestionnaire de paie",
      "controleur de gestion",
      "auditeur",
      "fiscaliste",
      "tresorier",
      "credit officer",
      "analyste financier",
      "bookkeeper",
      "conseiller bancaire",
      "charge de clientele",
      "gestionnaire de sinistres",
      "courtier",
      "actuaire",
    ],
  },
  {
    id: "rh",
    label: "Ressources humaines",
    triggers: ["ressources humaines", "rh", "recrutement", "paie", "talent"],
    terms: [
      "charge de recrutement",
      "recruteur",
      "gestionnaire rh",
      "gestionnaire de paie",
      "responsable rh",
      "talent acquisition",
      "formation",
      "administration du personnel",
      "chargee de recrutement",
      "hr business partner",
    ],
  },
  {
    id: "marketing",
    label: "Marketing et communication",
    triggers: ["marketing", "communication", "community", "seo", "sea", "publicite"],
    terms: [
      "charge de communication",
      "community manager",
      "seo",
      "sea",
      "content manager",
      "social media",
      "graphiste",
      "designer",
      "ux",
      "ui",
      "copywriter",
      "evenementiel",
      "charge de marketing",
      "brand manager",
      "webmarketer",
      "redacteur web",
    ],
  },
  {
    id: "juridique",
    label: "Juridique",
    triggers: ["juridique", "droit", "avocat", "notaire", "legal"],
    terms: [
      "juriste",
      "avocat",
      "notaire",
      "paralegal",
      "clerc",
      "fiscaliste",
      "compliance",
      "legal counsel",
      "greffier",
      "assistant juridique",
    ],
  },
  {
    id: "administration",
    label: "Administration et secrétariat",
    triggers: ["administration", "secretariat", "assistant", "bureau", "back office"],
    terms: [
      "secretaire",
      "assistant administratif",
      "assistant de direction",
      "employe administratif",
      "receptionniste",
      "gestionnaire administratif",
      "office manager",
      "data entry",
      "back office",
      "agent administratif",
    ],
  },
  {
    id: "enseignement",
    label: "Enseignement et formation",
    triggers: ["enseignement", "formation", "education", "professeur", "formateur"],
    terms: [
      "professeur",
      "instituteur",
      "formateur",
      "animateur",
      "educateur",
      "teacher",
      "trainer",
      "coordinateur pedagogique",
      "enseignant",
      "moniteur",
    ],
  },
  {
    id: "industrie",
    label: "Industrie et maintenance",
    triggers: ["industrie", "production", "maintenance", "usine", "technique"],
    terms: [
      "operateur de production",
      "technicien de maintenance",
      "mecanicien",
      "electricien",
      "soudeur",
      "tourneur",
      "fraiseur",
      "automaticien",
      "electromecanicien",
      "qualite",
      "methodes",
      "lean",
      "agent de maintenance",
      "technicien industriel",
    ],
  },
  {
    id: "agriculture",
    label: "Agriculture et environnement",
    triggers: ["agriculture", "environnement", "nature", "espaces verts", "horticulture"],
    terms: [
      "agriculteur",
      "ouvrier agricole",
      "jardinier",
      "paysagiste",
      "horticulteur",
      "forestier",
      "environnement",
      "dechets",
      "eau",
      "energies renouvelables",
      "agent forestier",
    ],
  },
  {
    id: "securite",
    label: "Sécurité et gardiennage",
    triggers: ["securite", "gardiennage", "surveillance", "prevention"],
    terms: [
      "agent de securite",
      "gardien",
      "surveillant",
      "videaste",
      "agent de prevention",
      "securite incendie",
      "agent de gardiennage",
    ],
  },
  {
    id: "social",
    label: "Social et aide à la personne",
    triggers: ["social", "aide a la personne", "accompagnement", "insertion"],
    terms: [
      "assistant social",
      "educateur specialise",
      "aide a domicile",
      "auxiliaire de vie",
      "animateur socio-culturel",
      "moniteur",
      "accompagnant",
      "insertion professionnelle",
    ],
  },
  {
    id: "proprete",
    label: "Propreté et entretien",
    triggers: ["proprete", "nettoyage", "menage", "entretien"],
    terms: [
      "agent d'entretien",
      "agent de proprete",
      "technicien de surface",
      "laveur de vitres",
      "femme de menage",
      "agent de nettoyage",
    ],
  },
  {
    id: "beaute",
    label: "Beauté et artisanat",
    triggers: ["beaute", "coiffure", "esthetique", "artisanat"],
    terms: [
      "coiffeur",
      "coiffeuse",
      "estheticienne",
      "prothesiste ongulaire",
      "barbier",
      "tapissier",
      "ebeniste",
      "bijoutier",
    ],
  },
  {
    id: "manuel",
    label: "Métiers manuels",
    triggers: [
      "manuel",
      "manuelle",
      "manuels",
      "manuelles",
      "metier manuel",
      "ouvrier",
      "ouvriere",
      "artisan",
      "artisanat",
      "terrain",
      "chantier",
      "atelier",
      "fabrication",
      "montage",
      "installation",
      "reparation",
    ],
    // Explicit trades, not the generic terms of the families: "serveur",
    // "qualite" or "environnement" would pull office and IT jobs into a
    // "manuel" search. Unknown trades are covered by the learned neighbours.
    terms: [
      "macon",
      "maconnerie",
      "coffreur",
      "ferrailleur",
      "charpentier",
      "couvreur",
      "plombier",
      "plomberie",
      "electricien",
      "peintre",
      "carreleur",
      "menuisier",
      "terrassier",
      "grutier",
      "paveur",
      "briqueteur",
      "finisseur",
      "conducteur de travaux",
      "chef de chantier",
      "operateur de production",
      "technicien de maintenance",
      "mecanicien",
      "mecanicienne",
      "electromecanicien",
      "automaticien",
      "soudeur",
      "soudeuse",
      "tourneur",
      "fraiseur",
      "chaudronnier",
      "ajusteur",
      "monteur",
      "installateur",
      "reparateur",
      "agent de maintenance",
      "technicien industriel",
      "cariste",
      "magasinier",
      "preparateur de commandes",
      "manutentionnaire",
      "demenageur",
      "chauffeur",
      "livreur",
      "agent de quai",
      "conducteur de poids lourd",
      "jardinier",
      "paysagiste",
      "agriculteur",
      "ouvrier agricole",
      "forestier",
      "horticulteur",
      "agent d'entretien",
      "agent de proprete",
      "technicien de surface",
      "laveur de vitres",
      "femme de menage",
      "coiffeur",
      "coiffeuse",
      "estheticienne",
      "barbier",
      "cuisinier",
      "chef de cuisine",
      "commis",
      "boulanger",
      "patissier",
      "boucher",
      "pizzaiolo",
    ],
  },
  {
    id: "tourisme",
    label: "Tourisme et loisirs",
    triggers: ["tourisme", "voyage", "loisirs", "animation"],
    terms: [
      "agent de voyage",
      "animateur touristique",
      "guide",
      "conseiller voyages",
      "animateur de loisirs",
    ],
  },
];

/**
 * Narrower concepts: a query such as "react" or "data" should stay in its role
 * instead of pulling the whole IT family.
 */
export const ROLE_CONCEPTS: JobConcept[] = [
  {
    id: "developpement",
    label: "Développement logiciel",
    triggers: [
      "developpeur",
      "developpeuse",
      "developpement",
      "programmeur",
      "programmeuse",
      "dev",
      "software",
    ],
    terms: [
      "developpeur",
      "developpeuse",
      "developpement",
      "programmeur",
      "programmeuse",
      "software",
      "frontend",
      "front-end",
      "backend",
      "back-end",
      "fullstack",
      "full-stack",
      "microservices",
      "java",
      "python",
      "javascript",
      "typescript",
      "react",
      "angular",
      "vue",
      "node",
      "php",
      "csharp",
      "c#",
      "dotnet",
      ".net",
      "sql",
      "git",
      "devops",
    ],
  },
  {
    id: "data",
    label: "Data et analyse",
    triggers: ["data", "bi", "business intelligence", "analyste", "etl", "statistiques"],
    terms: [
      "data",
      "data analyst",
      "data scientist",
      "business intelligence",
      "bi",
      "etl",
      "big data",
      "machine learning",
      "intelligence artificielle",
      "ia",
      "sql",
      "python",
      "power bi",
      "tableau",
      "statistiques",
      "statisticien",
      "analyste",
    ],
  },
  {
    id: "reseau",
    label: "Réseaux et systèmes",
    triggers: ["reseau", "reseaux", "network", "sysadmin", "systeme", "systemes", "infrastructure"],
    terms: [
      "reseau",
      "reseaux",
      "network",
      "systeme",
      "systemes",
      "systeme d'information",
      "sysadmin",
      "administrateur systeme",
      "administrateur reseau",
      "technicien reseau",
      "infrastructure",
      "virtualisation",
      "linux",
      "windows server",
      "cisco",
    ],
  },
  {
    id: "cyber",
    label: "Cybersécurité",
    triggers: ["cyber", "cybersecurite", "pentest", "soc", "rssi", "securite informatique"],
    terms: [
      "cybersecurite",
      "cyber",
      "securite informatique",
      "soc",
      "pentest",
      "rssi",
      "analyste securite",
      "security engineer",
      "soc analyst",
    ],
  },
  {
    id: "support",
    label: "Support informatique",
    triggers: ["support", "helpdesk", "hotline", "service desk"],
    terms: [
      "support informatique",
      "helpdesk",
      "hotline",
      "technicien support",
      "support technique",
      "service desk",
      "technicien informatique",
    ],
  },
  {
    id: "devops",
    label: "Cloud et DevOps",
    triggers: ["devops", "sre", "cloud", "kubernetes"],
    terms: ["devops", "sre", "cloud", "kubernetes", "docker", "aws", "azure", "terraform", "ci/cd"],
  },
  {
    id: "qa",
    label: "Qualité logicielle",
    triggers: ["qa", "testeur", "testing", "recette"],
    terms: ["qa", "testeur", "testing", "recette", "test automation", "quality assurance"],
  },
  {
    id: "erp",
    label: "ERP et CRM",
    triggers: ["erp", "sap", "crm", "salesforce", "odoo"],
    terms: ["erp", "sap", "crm", "salesforce", "odoo", "business analyst", "consultant erp"],
  },
];

const ALL_CONCEPTS = [...JOB_FAMILIES, ...ROLE_CONCEPTS];
const CONCEPT_BY_ID = new Map(ALL_CONCEPTS.map((concept) => [concept.id, concept]));

/** Recursively resolves umbrella concepts, with a guard against cycles. */
function termsForConcept(concept: JobConcept, seen = new Set<string>()): string[] {
  if (seen.has(concept.id)) return [];
  seen.add(concept.id);

  const included = (concept.includes ?? []).flatMap((id) => {
    const child = CONCEPT_BY_ID.get(id);
    return child ? termsForConcept(child, seen) : [];
  });

  return [...concept.terms, ...included];
}

/** Families usable to classify an offer; the "manuel" umbrella is cross-cutting. */
const CLASSIFIABLE_FAMILIES = JOB_FAMILIES.filter((family) => family.id !== "manuel");

interface FamilyMatcher {
  id: string;
  terms: string[];
}

/**
 * Normalisation for classification: besides accents and case, punctuation is
 * turned into spaces so "Infirmier(ère)" and "full-stack" tokenise cleanly.
 */
function normalizeForClassify(value: string): string {
  return normalizeSearchText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const FAMILY_MATCHERS: FamilyMatcher[] = CLASSIFIABLE_FAMILIES.map((family) => ({
  id: family.id,
  terms: [...new Set(termsForConcept(family).map(normalizeForClassify).filter(Boolean))],
}));

/** Readable label for a family id, used by the statistics page. */
export const JOB_FAMILY_LABEL_BY_ID = new Map(
  JOB_FAMILIES.map((family) => [family.id, family.label]),
);

/** First trigger of a family, used as a search keyword link. */
export const JOB_FAMILY_TRIGGER_BY_ID = new Map(
  JOB_FAMILIES.map((family) => [family.id, family.triggers[0] ?? family.id]),
);

function termMatches(term: string, tokens: Set<string>, padded: string): boolean {
  if (term.includes(" ")) return padded.includes(` ${term}`);
  // Very short terms ("ia", "qa") must match a whole word, never a substring.
  if (term.length < 4) return tokens.has(term);
  for (const token of tokens) {
    if (token === term) return true;
    // Tolerate French plurals and feminine forms ("infirmier" → "infirmiers").
    if (token.length - term.length <= 2 && token.startsWith(term)) return true;
  }
  return false;
}

/**
 * Assigns an offer to zero or more job families from its title and metier.
 *
 * Uses the same curated lexicon as the search, matching on whole words so "ia"
 * is not found inside "social". An offer can belong to several families (an
 * electrician is both construction and industry); the caller counts it once per
 * matching family. Returns ids, ordered like `JOB_FAMILIES`.
 */
export function classifyJobFamilies(text: string, metier?: string | null): string[] {
  const normalized = normalizeForClassify(`${text} ${metier ?? ""}`);
  if (!normalized) return [];

  const tokens = new Set(normalized.split(" ").filter(Boolean));
  const padded = ` ${normalized} `;

  return FAMILY_MATCHERS.filter((family) =>
    family.terms.some((term) => termMatches(term, tokens, padded)),
  ).map((family) => family.id);
}

const STOPWORDS = new Set([
  "de",
  "la",
  "le",
  "les",
  "des",
  "du",
  "un",
  "une",
  "et",
  "ou",
  "pour",
  "avec",
  "dans",
  "sur",
  "en",
  "au",
  "aux",
  "par",
  "plus",
  "est",
  "sont",
  "ce",
  "cette",
  "ces",
  "mon",
  "ma",
  "mes",
  "poste",
  "emploi",
  "offre",
  "job",
]);

const MAX_TERMS = 120;

const TRIGGER_INDEX = new Map<string, JobConcept[]>();
for (const concept of ALL_CONCEPTS) {
  for (const trigger of concept.triggers) {
    const normalized = normalizeSearchText(trigger);
    if (!normalized) continue;
    TRIGGER_INDEX.set(normalized, [...(TRIGGER_INDEX.get(normalized) ?? []), concept]);
  }
}

export interface ExpandedToken {
  /** The typed token first, then its concept terms. Empty for a stop word. */
  terms: string[];
  conceptIds: string[];
}

export function expandSearchToken(raw: string): ExpandedToken {
  const token = normalizeSearchText(raw);
  if (!token || STOPWORDS.has(token)) {
    return { terms: [], conceptIds: [] };
  }

  const concepts = TRIGGER_INDEX.get(token) ?? [];
  const terms = new Set<string>([token]);
  for (const concept of concepts) {
    for (const term of termsForConcept(concept)) {
      const normalized = normalizeSearchText(term);
      if (normalized) terms.add(normalized);
    }
  }

  return {
    terms: [...terms].slice(0, MAX_TERMS),
    conceptIds: concepts.map((concept) => concept.id),
  };
}

/** Concepts a token activates, used by tests and future suggestion UIs. */
export function conceptsForToken(raw: string): JobConcept[] {
  return TRIGGER_INDEX.get(normalizeSearchText(raw)) ?? [];
}

/** Every term in the lexicon, for diagnostics. */
export function allConceptTerms(): string[] {
  return [...new Set(ALL_CONCEPTS.flatMap((concept) => termsForConcept(concept)))];
}
export interface RelatedConcept {
  id: string;
  label: string;
  /** Keyword to add when the visitor clicks the suggestion. */
  trigger: string;
  overlap: number;
}

/**
 * Suggests sibling concepts that share vocabulary with the current query.
 *
 * "informatique" yields the IT roles (data, réseau, cyber, support…); a role
 * query yields the family and its other roles. No database call.
 */
export function relatedConceptsForKeywords(keywords: string[], limit = 6): RelatedConcept[] {
  const matched = new Map<string, JobConcept>();
  const matchedTerms = new Set<string>();

  for (const keyword of keywords) {
    for (const token of normalizeSearchText(keyword).split(" ").filter(Boolean)) {
      for (const concept of conceptsForToken(token)) {
        matched.set(concept.id, concept);
        for (const term of termsForConcept(concept)) matchedTerms.add(normalizeSearchText(term));
      }
    }
  }

  if (matched.size === 0) return [];

  const scored: RelatedConcept[] = [];
  for (const candidate of ALL_CONCEPTS) {
    if (matched.has(candidate.id)) continue;

    let overlap = 0;
    for (const term of termsForConcept(candidate)) {
      if (matchedTerms.has(normalizeSearchText(term))) overlap += 1;
    }
    if (overlap === 0) continue;

    scored.push({
      id: candidate.id,
      label: candidate.label,
      trigger: candidate.triggers[0] ?? candidate.id,
      overlap,
    });
  }

  return scored
    .sort((a, b) => b.overlap - a.overlap || a.label.localeCompare(b.label, "fr"))
    .slice(0, limit);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0] ?? 0;
    previous[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = previous[j] ?? 0;
      previous[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = saved;
    }
  }
  return previous[b.length] ?? a.length;
}

/**
 * Typo recovery for a zero-result query. Only returns close matches from the
 * known lexicon; it never silently rewrites the user's search.
 */
export function suggestKeywords(keywords: string[], limit = 3): string[] {
  const dictionary = new Set<string>([...TRIGGER_INDEX.keys(), ...allConceptTerms()]);
  const suggestions: Array<{ term: string; distance: number }> = [];
  const seen = new Set<string>();

  for (const keyword of keywords) {
    const token = normalizeSearchText(keyword);
    if (!token || token.length < 3) continue;

    for (const term of dictionary) {
      if (term === token || term.startsWith(`${token} `)) continue;
      if (Math.abs(term.length - token.length) > 2) continue;
      const distance = levenshtein(token, term);
      if (distance > 2 || seen.has(term)) continue;
      seen.add(term);
      suggestions.push({ term, distance });
    }
  }

  return suggestions
    .sort((a, b) => a.distance - b.distance || a.term.localeCompare(b.term, "fr"))
    .slice(0, limit)
    .map((suggestion) => suggestion.term);
}
