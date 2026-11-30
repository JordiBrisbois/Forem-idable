export interface ScoutEstimateInput {
  categories: number;
  radiusMeters: number;
  scrapeEmails: boolean;
}

/**
 * Rough product estimate, not a promise.
 *
 * Overpass is queried in batches of three categories with a three-second pause;
 * scraping is per-website and much slower when a site yields nothing. The radius
 * factor accounts for denser/larger areas.
 */
export function estimateScoutSeconds({
  categories,
  radiusMeters,
  scrapeEmails,
}: ScoutEstimateInput): number {
  const batches = Math.max(1, Math.ceil(categories / 3));
  const density = radiusMeters >= 15000 ? 1.6 : radiusMeters >= 8000 ? 1.25 : 1;
  const discovery = (batches * 8 + 8) * density;
  const scraping = scrapeEmails ? Math.min(180, categories * 6) : 0;
  return Math.max(10, Math.round(discovery + scraping));
}

export function formatScoutEstimate(seconds: number): string {
  if (seconds < 60) return `≈ ${Math.max(10, Math.round(seconds / 10) * 10)} s`;
  const minutes = Math.ceil(seconds / 60);
  return `≈ ${minutes} min`;
}
