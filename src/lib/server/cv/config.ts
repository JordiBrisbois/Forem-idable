import "server-only";

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function flag(value: string | undefined): boolean {
  return value === "1" || value?.toLowerCase() === "true";
}

/**
 * Server-only CV advice configuration.
 *
 * The provider URL, key and model live exclusively in env: an admin must not be
 * able to redirect CVs to another endpoint, even if the admin account is
 * compromised. Quotas are env defaults for the MVP and can later move to an
 * admin-managed table without changing this contract.
 */
export const cvAiConfig = {
  enabled: flag(process.env.CV_AI_ENABLED),
  apiKey: process.env.CV_AI_API_KEY?.trim() || "",
  baseUrl: (process.env.CV_AI_BASE_URL?.trim() || "https://api.commandcode.ai/provider/v1").replace(
    /\/+$/,
    "",
  ),
  model: process.env.CV_AI_MODEL?.trim() || "deepseek/deepseek-v4.1-flash",
  sessionId: process.env.CV_AI_SESSION_ID?.trim() || "",
  dailyLimit: positiveInt(process.env.CV_AI_DAILY_LIMIT, 3),
  monthlyLimit: positiveInt(process.env.CV_AI_MONTHLY_LIMIT, 15),
  timeoutMs: positiveInt(process.env.CV_AI_TIMEOUT_MS, 60_000),
  maxCvChars: positiveInt(process.env.CV_AI_MAX_CV_CHARS, 30_000),
  maxPdfBytes: 10 * 1024 * 1024,
  hardDailyPerUser: positiveInt(process.env.CV_AI_HARD_DAILY_PER_USER, 50),
  hardMonthlyPerUser: positiveInt(process.env.CV_AI_HARD_MONTHLY_PER_USER, 500),
  globalDailyRequests: positiveInt(process.env.CV_AI_GLOBAL_DAILY_REQUESTS, 1000),
  globalMonthlyBudgetUsd: Number(process.env.CV_AI_GLOBAL_MONTHLY_BUDGET_USD) || 100,
  inputCostPerMillionTokens: Number(process.env.CV_AI_INPUT_COST_PER_MILLION) || 0,
  outputCostPerMillionTokens: Number(process.env.CV_AI_OUTPUT_COST_PER_MILLION) || 0,
  maxPdfPages: 8,
} as const;

export function isCvAiConfigured(): boolean {
  return cvAiConfig.enabled && cvAiConfig.apiKey.length > 0;
}
