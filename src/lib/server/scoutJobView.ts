export interface ScoutJobRow {
  id: number;
  status: string;
  query: string;
  lat: string;
  lon: string;
  radius: number;
  categories: unknown;
  scrape_emails: boolean;
  total_steps: number;
  completed_steps: number;
  result_count: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

function parseCategories(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Maps the SQL row to the camelCase contract consumed by the Scout UI. */
export function toScoutJob(row: ScoutJobRow) {
  return {
    id: Number(row.id),
    status: row.status,
    query: row.query,
    lat: row.lat,
    lon: row.lon,
    radius: Number(row.radius),
    categories: parseCategories(row.categories),
    scrapeEmails: row.scrape_emails,
    totalSteps: Number(row.total_steps),
    completedSteps: Number(row.completed_steps),
    resultCount: Number(row.result_count),
    errorMessage: row.error_message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}
