export interface CountEntry {
  key: string;
  count: number;
}

export interface EmployerEntry {
  name: string;
  count: number;
}

export interface RegionalLanguages {
  region: string;
  total: number;
  languages: CountEntry[];
}

export interface DailyPoint {
  day: string;
  newOffers: number;
  publishedOffers: number;
  totalOffers: number | null;
}

export interface OfferStatsSnapshot {
  day: string;
  totalOffers: number | null;
  newOffers: number;
  publishedOffers: number;
  expiringSoon: number;
  byContract: Record<string, number>;
  byRegime: Record<string, number>;
  byRegion: Record<string, number>;
  bySector: Record<string, number>;
  /** Counts keyed by job-family id (see `JOB_FAMILIES`); an offer can match several. */
  byJobFamily: Record<string, number>;
  byLanguage: Record<string, number>;
  byCommune: Record<string, number>;
  topEmployers: EmployerEntry[];
  languagesByRegion: RegionalLanguages[];
  detailsCached: number;
  computedAt: string;
}

export interface OfferStats {
  snapshot: OfferStatsSnapshot | null;
  history: DailyPoint[];
}

export interface AdminQualityStats {
  totalOffers: number;
  detailsCached: number;
  missingCoordinates: number;
  missingCompany: number;
  missingPublicationDate: number;
  missingLocation: number;
  staleOffers: number;
  expiringSoon: number;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  ageMinutes: number | null;
}
