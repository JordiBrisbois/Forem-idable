import { type ContractType } from "@/lib/contractType";
import { locationCache, type LocationEntry } from "@/services/location/locationCache";

const CONTRACT_ALIASES: Record<string, ContractType> = {
  cdi: "CDI",
  cdd: "CDD",
  stage: "STAGE",
  stagiaire: "STAGE",
  alternance: "ALTERNANCE",
  apprentissage: "ALTERNANCE",
  interim: "INTERIM",
  interimaire: "INTERIM",
  independant: "FREELANCE",
  independante: "FREELANCE",
  freelance: "FREELANCE",
  vie: "VIE",
  "contrat pro": "CONTRAT_PRO",
};

const STOPWORDS = new Set([
  "a",
  "au",
  "aux",
  "avec",
  "ce",
  "ces",
  "cette",
  "dans",
  "de",
  "des",
  "du",
  "en",
  "et",
  "la",
  "le",
  "les",
  "mon",
  "ma",
  "mes",
  "ou",
  "par",
  "pour",
  "sur",
  "un",
  "une",
]);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export interface ParsedNaturalQuery {
  keywords: string[];
  locations: LocationEntry[];
  contractTypes: ContractType[];
}

/**
 * Extracts structured criteria from the keyword chips.
 *
 * "développeur namur cdi" becomes keywords:["développeur"], location Namur,
 * contract CDI. Only exact/prefix location names are promoted, so a job word
 * is never mistaken for a city; unknown tokens stay as keywords.
 */
export function parseNaturalQuery(keywords: string[]): ParsedNaturalQuery {
  const remaining: string[] = [];
  const locations: LocationEntry[] = [];
  const contractTypes: ContractType[] = [];
  const seenLocations = new Set<string>();
  const seenContracts = new Set<ContractType>();

  for (const keyword of keywords) {
    const normalized = normalize(keyword);
    if (!normalized) continue;

    const contract = CONTRACT_ALIASES[normalized];
    if (contract) {
      if (!seenContracts.has(contract)) {
        seenContracts.add(contract);
        contractTypes.push(contract);
      }
      continue;
    }

    if (STOPWORDS.has(normalized)) continue;

    const exactMatch = locationCache
      .search(normalized)
      .find((entry) => normalize(entry.name) === normalized)
      ?? locationCache
        .search(normalized)
        .find((entry) => normalize(entry.name).startsWith(normalized));

    if (exactMatch && !seenLocations.has(exactMatch.id)) {
      seenLocations.add(exactMatch.id);
      locations.push(exactMatch);
      continue;
    }

    remaining.push(keyword);
  }

  return { keywords: remaining, locations, contractTypes };
}
