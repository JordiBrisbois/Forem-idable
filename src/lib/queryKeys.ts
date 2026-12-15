/**
 * Centralised React Query keys. Invalidation is only correct when the producer
 * and the consumer agree on the prefix, so every key lives here.
 */
export const queryKeys = {
  dashboard: ["dashboard"] as const,
  applicationsAll: ["applications"] as const,
  applications: (userId: number) => ["applications", userId] as const,
  coachingAll: ["coaching"] as const,
  coachingSettings: ["coaching", "settings"] as const,
  coachingPrograms: ["coaching", "programs"] as const,
  adminCoachingAll: ["admin", "coaching"] as const,
  adminCoaching: {
    settings: ["admin", "coaching", "settings"] as const,
    programs: ["admin", "coaching", "programs"] as const,
    stages: ["admin", "coaching", "stages"] as const,
  },
  adminAll: ["admin"] as const,
  admin: {
    apiKeys: ["admin", "api-keys"] as const,
    featuredSearches: ["admin", "featured-searches"] as const,
    deletionRequests: ["admin", "deletion-requests"] as const,
    legalHolds: ["admin", "legal-holds"] as const,
    disclosureLogs: ["admin", "disclosure-logs"] as const,
    auditLogs: ["admin", "audit-logs"] as const,
    ai: ["admin", "ai"] as const,
  },
  offers: {
    facets: ["offers", "facets"] as const,
    contractTypes: ["offers", "contract-types"] as const,
    detailAll: ["offers", "detail"] as const,
    detail: (offerId: string) => ["offers", "detail", offerId] as const,
    similarAll: ["offers", "similar"] as const,
    similar: (offerId: string) => ["offers", "similar", offerId] as const,
    mirrorStatus: ["offers", "mirror-status"] as const,
  },
  scoutAll: ["scout"] as const,
  scout: {
    jobs: ["scout", "jobs"] as const,
    jobAll: ["scout", "job"] as const,
    job: (jobId: number) => ["scout", "job", jobId] as const,
    companiesAll: ["scout", "companies"] as const,
    companies: (query: string) => ["scout", "companies", query] as const,
  },
} as const;
