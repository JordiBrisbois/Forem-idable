/**
 * Analytics script configuration.
 *
 * The provider is not hardcoded: any Umami-compatible script (cloud Umami,
 * self-hosted Umami, or a compatible alternative) can be pointed at through
 * `NEXT_PUBLIC_ANALYTICS_SCRIPT_URL`. The legacy `UMAMI_*` names are still read
 * when the generic `ANALYTICS_*` ones are unset.
 */
const DEFAULT_ANALYTICS_SCRIPT_URL = "https://cloud.umami.is/script.js";
const DEFAULT_ANALYTICS_PROVIDER_NAME = "Umami";

function getAllowedAnalyticsHosts(): string[] {
  const raw = process.env.ANALYTICS_ALLOWED_HOSTS ?? process.env.UMAMI_ALLOWED_HOSTS;
  return (raw ?? "cloud.umami.is")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
}

export function getAnalyticsProviderName(rawName?: string): string {
  return rawName?.trim() || DEFAULT_ANALYTICS_PROVIDER_NAME;
}

export function isAnalyticsFlagEnabled(value?: string): boolean {
  return value?.trim().toLowerCase() === "true";
}

export function sanitizeAnalyticsScriptUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim() || DEFAULT_ANALYTICS_SCRIPT_URL;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:") return "";
    if (!url.pathname.endsWith("/script.js")) return "";
    if (!getAllowedAnalyticsHosts().includes(url.hostname)) return "";
    return url.toString();
  } catch {
    return "";
  }
}
