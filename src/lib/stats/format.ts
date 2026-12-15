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
  limit = 8,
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
