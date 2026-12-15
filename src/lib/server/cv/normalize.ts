import type { CvAdviceResult } from "@/lib/server/schema/cv";

type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function pick(source: UnknownRecord, keys: string[]): unknown {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim()
    .slice(0, max);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function matchLevel(value: unknown): CvAdviceResult["matchLevel"] {
  const normalized = text(value, 40).toLowerCase();
  if (/(strong|fort|bonne|excellent|high|good)/.test(normalized)) return "strong";
  if (/(weak|faible|low|poor|insuffisant)/.test(normalized)) return "weak";
  return "partial";
}

function strengths(value: unknown): CvAdviceResult["strengths"] {
  return list(value)
    .map((item) => {
      if (typeof item === "string") return { label: text(item, 160), evidence: "" };
      const entry = record(item);
      return {
        label: text(pick(entry, ["label", "title", "name", "skill", "competence", "point"]), 160),
        evidence: text(
          pick(entry, ["evidence", "proof", "detail", "description", "source", "justification"]),
          300,
        ),
      };
    })
    .filter((item) => item.label)
    .slice(0, 6);
}

function gaps(value: unknown): CvAdviceResult["gaps"] {
  return list(value)
    .map((item) => {
      if (typeof item === "string") return { label: text(item, 160), advice: "" };
      const entry = record(item);
      return {
        label: text(
          pick(entry, ["label", "title", "name", "skill", "competence", "gap", "point"]),
          160,
        ),
        advice: text(
          pick(entry, ["advice", "recommendation", "action", "conseil", "how", "suggestion"]),
          300,
        ),
      };
    })
    .filter((item) => item.label)
    .slice(0, 6);
}

function keywords(value: unknown): string[] {
  return list(value)
    .map((item) => {
      if (typeof item === "string") return text(item, 60);
      const entry = record(item);
      return text(pick(entry, ["label", "keyword", "name", "term", "value"]), 60);
    })
    .filter(Boolean)
    .slice(0, 12);
}

function rewrites(value: unknown): CvAdviceResult["bulletRewrites"] {
  return list(value)
    .map((item) => {
      if (typeof item === "string") return { before: "", after: text(item, 600) };
      const entry = record(item);
      return {
        before: text(
          pick(entry, ["before", "original", "current", "actuel", "avant", "bullet"]),
          400,
        ),
        after: text(
          pick(entry, ["after", "improved", "rewrite", "suggested", "reformulation", "apres"]),
          600,
        ),
      };
    })
    .filter((item) => item.after)
    .slice(0, 6);
}

function adviceItems(value: unknown): string[] {
  return list(value)
    .map((item) => {
      if (typeof item === "string") return text(item, 400);
      const entry = record(item);
      return text(pick(entry, ["advice", "text", "label", "conseil", "recommendation"]), 400);
    })
    .filter(Boolean)
    .slice(0, 6);
}

function coverLetter(value: unknown): string | undefined {
  if (typeof value === "string") return text(value, 4000) || undefined;
  const entry = record(value);
  return text(pick(entry, ["text", "content", "letter", "lettre"]), 4000) || undefined;
}

function unwrap(raw: unknown): UnknownRecord {
  const root = record(raw);
  for (const key of ["analysis", "result", "data", "advice", "feedback"]) {
    const nested = root[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const candidate = record(nested);
      if (Object.keys(candidate).length > 0) return candidate;
    }
  }
  return root;
}

/**
 * Normalises the model's variable key names/shapes into the one contract the UI
 * and database expect. Unknown keys are dropped later by Zod.
 */
export function normalizeCvAdvice(raw: unknown): CvAdviceResult {
  const root = unwrap(raw);
  const level = matchLevel(
    pick(root, ["matchLevel", "match_level", "match", "level", "correspondance", "score"]),
  );
  const summary =
    text(
      pick(root, ["summary", "resume", "synthese", "overview", "description", "analyse"]),
      800,
    ) ||
    (level === "strong"
      ? "Votre CV correspond bien aux attentes principales de cette offre."
      : level === "weak"
        ? "Votre CV est encore éloigné des attentes principales de cette offre."
        : "Votre CV correspond partiellement aux attentes de cette offre.");

  const letter = coverLetter(pick(root, ["coverLetter", "cover_letter", "lettre", "motivation"]));

  return {
    matchLevel: level,
    summary,
    strengths: strengths(
      pick(root, ["strengths", "points_forts", "pointsForts", "atouts", "forces"]),
    ),
    gaps: gaps(
      pick(root, [
        "gaps",
        "ecarts",
        "écarts",
        "weaknesses",
        "axes_amelioration",
        "axes",
        "manques",
      ]),
    ),
    missingKeywords: keywords(
      pick(root, [
        "missingKeywords",
        "missing_keywords",
        "mots_cles_manquants",
        "motsClesManquants",
        "keywords_missing",
      ]),
    ),
    bulletRewrites: rewrites(
      pick(root, ["bulletRewrites", "bullet_rewrites", "rewrites", "puces", "reformulations"]),
    ),
    advice: adviceItems(pick(root, ["advice", "conseils", "recommendations", "actions"])),
    ...(letter ? { coverLetter: letter } : {}),
  };
}
