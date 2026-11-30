export interface Job {
  id: string;
  title: string;
  company?: string;
  location: string;
  contractType: string;
  /** Raw upstream label, shown when the normalized bucket is AUTRE. */
  contractTypeRaw?: string;
  publicationDate: string;
  url: string;
  description?: string;
  source: 'forem' | 'linkedin' | 'indeed' | 'adzuna';
  /** Distance to the searched point, when a "around me" search is active. */
  distanceKm?: number;
  pdfUrl?: string;
  /** Number of near-identical offers in this group (including this one). */
  duplicateCount?: number;
  /** Internal grouping key, used by the duplicates dialog. */
  duplicateKey?: string;
}
