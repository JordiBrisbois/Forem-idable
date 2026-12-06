export interface CvProfileMeta {
  id: number;
  label: string;
  fileName: string;
  contentHash: string;
  pages: number;
  isDefault: boolean;
  updatedAt: string;
}

export interface CvQuotaWindow {
  used: number;
  limit: number;
  remaining: number;
}

export interface CvQuota {
  plan: string;
  source: string;
  daily: CvQuotaWindow;
  monthly: CvQuotaWindow;
  hardCapped: boolean;
  globalBlocked: boolean;
}

export interface CvStatus {
  configured: boolean;
  model: string;
  profiles: CvProfileMeta[];
  defaultProfileId: number | null;
  quota: CvQuota;
}

export interface CvAdviceResult {
  matchLevel: "strong" | "partial" | "weak";
  summary: string;
  strengths: Array<{ label: string; evidence: string }>;
  gaps: Array<{ label: string; advice: string }>;
  missingKeywords: string[];
  bulletRewrites: Array<{ before: string; after: string }>;
  advice: string[];
  coverLetter?: string;
}

export interface CvAdviceResponse {
  advice: CvAdviceResult;
  cached: boolean;
  profileId: number;
  quota: CvQuota;
}
