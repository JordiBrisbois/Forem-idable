export interface CvProfileMeta {
  fileName: string;
  contentHash: string;
  pages: number;
  updatedAt: string;
}

export interface CvQuotaWindow {
  used: number;
  limit: number;
  remaining: number;
}

export interface CvQuota {
  daily: CvQuotaWindow;
  monthly: CvQuotaWindow;
}

export interface CvStatus {
  configured: boolean;
  model: string;
  profile: CvProfileMeta | null;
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
  quota: CvQuota;
}
