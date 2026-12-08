import { type ContractType } from "@/lib/contractType";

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
  contractTypes: ContractType[];
}

/**
 * Extracts structured criteria from the keyword chips.
 *
 * "développeur namur cdi" becomes keywords:["développeur","namur"] and contract
 * CDI. Place names stay keywords on purpose: the mirror's full-text search
 * already matches location labels, so location filtering is owned by the server.
 * Structured locations come from the autocomplete instead.
 */
export function parseNaturalQuery(keywords: string[]): ParsedNaturalQuery {
  const remaining: string[] = [];
  const contractTypes: ContractType[] = [];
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

    remaining.push(keyword);
  }

  return { keywords: remaining, contractTypes };
}
