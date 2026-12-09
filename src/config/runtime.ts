import {
  getAnalyticsProviderName,
  isAnalyticsFlagEnabled,
  sanitizeAnalyticsScriptUrl,
} from "@/lib/analytics";
import { isSearchGoal, type SearchGoal } from "@/types/preferences";

export function sanitizeDisplayText(value?: string) {
  return value?.trim().replace(/\\(['"])/g, "$1") || "";
}

export function sanitizeHyphenSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function sanitizeUnderscoreSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_{2,}/g, "_");
}

export interface AppRuntimeConfig {
  app: {
    name: string;
    baseUrl: string;
    title: string;
    titleSuffix: string;
    metaDescription: string;
    tagline: string;
    sourceLinkLabel: string;
    exportFilenamePrefix: string;
    storageNamespace: string;
    sessionCookieName: string;
    calendarUidDomain: string;
    currentYear: number;
  };
  brand: {
    copyrightName: string;
    logoUrl: string;
    monogram: string;
    color: string;
  };
  privacy: {
    controllerName: string;
    contactEmail: string;
    sourceUrl: string;
    lastUpdatedLabel: string;
  };
  auth: {
    passwordResetEnabled: boolean;
  };
  analytics: {
    enabled: boolean;
    providerName: string;
    websiteId: string;
    scriptUrl: string;
  };
  features: {
    jobSearch: boolean;
    publicRegistration: boolean;
  };
  defaults: {
    searchGoal: SearchGoal;
  };
  observability: {
    enabled: boolean;
    sentryDsn: string;
    environment: string;
    release: string;
    tracesSampleRate: number;
  };
}

export type RuntimeEnvSource = Record<string, string | undefined>;

export const DEFAULT_APP_NAME = "Mon établissement";

function sanitizeSentryDsn(value: string | undefined, nodeEnv: string | undefined) {
  const raw = value?.trim();
  if (!raw) return "";

  try {
    const url = new URL(raw);
    const isHttps = url.protocol === "https:";
    const isDevHttp = url.protocol === "http:" && nodeEnv !== "production";
    return isHttps || isDevHttp ? url.toString() : "";
  } catch {
    return "";
  }
}

function parseSampleRate(value: string | undefined) {
  const parsed = Number(value?.trim());
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(1, Math.max(0, parsed));
}

export function buildRuntimeConfig(env: RuntimeEnvSource): AppRuntimeConfig {
  const appName =
    sanitizeDisplayText(env.APP_NAME) ||
    sanitizeDisplayText(env.PRIVACY_PROJECT_LABEL) ||
    DEFAULT_APP_NAME;
  const titleSuffix = sanitizeDisplayText(env.APP_TITLE_SUFFIX) || "Accompagnement";
  const exportFilenamePrefix =
    env.APP_EXPORT_FILENAME_PREFIX?.trim() || sanitizeHyphenSlug(appName) || "app";
  const storageNamespace =
    env.APP_STORAGE_NAMESPACE?.trim() || sanitizeUnderscoreSlug(exportFilenamePrefix) || "app";
  const parsedGoal = isSearchGoal(env.DEFAULT_SEARCH_GOAL)
    ? env.DEFAULT_SEARCH_GOAL
    : undefined;
  const currentYear = new Date().getFullYear();
  const sentryDsn = sanitizeSentryDsn(env.SENTRY_DSN, env.NODE_ENV);
  const sentryEnabled =
    env.SENTRY_ENABLED?.trim().toLowerCase() !== "false" && Boolean(sentryDsn);
  const sentryEnvironment =
    sanitizeDisplayText(env.SENTRY_ENVIRONMENT) || env.NODE_ENV || "development";
  const sentryRelease =
    sanitizeDisplayText(env.SENTRY_RELEASE) ||
    sanitizeDisplayText(env.SOURCE_COMMIT) ||
    sanitizeDisplayText(env.COOLIFY_COMMIT) ||
    sanitizeDisplayText(env.GIT_SHA);

  return {
    app: {
      name: appName,
      baseUrl: env.APP_BASE_URL?.trim() || env.COOLIFY_URL?.trim() || "",
      title: sanitizeDisplayText(env.APP_TITLE) || `${appName} - ${titleSuffix}`,
      titleSuffix,
      metaDescription:
        sanitizeDisplayText(env.APP_META_DESCRIPTION) ||
        "Suivi d'accompagnement et recherche d'offres.",
      tagline: sanitizeDisplayText(env.APP_TAGLINE),
      sourceLinkLabel: sanitizeDisplayText(env.APP_SOURCE_LINK_LABEL) || "Code source",
      exportFilenamePrefix,
      storageNamespace,
      sessionCookieName:
        env.APP_SESSION_COOKIE_NAME?.trim() || `${storageNamespace}_session`,
      calendarUidDomain: env.APP_CALENDAR_UID_DOMAIN?.trim() || exportFilenamePrefix || "app",
      currentYear,
    },
    brand: {
      copyrightName:
        sanitizeDisplayText(env.COPYRIGHT_NAME) ||
        sanitizeDisplayText(env.PRIVACY_CONTROLLER_NAME) ||
        appName,
      logoUrl: env.APP_LOGO_URL?.trim() || "",
      monogram: sanitizeDisplayText(env.APP_LOGO_MONOGRAM),
      color: env.APP_BRAND_COLOR?.trim() || "",
    },
    privacy: {
      controllerName: sanitizeDisplayText(env.PRIVACY_CONTROLLER_NAME),
      contactEmail: env.PRIVACY_CONTACT_EMAIL?.trim() || "",
      sourceUrl: env.PRIVACY_SOURCE_URL?.trim() || "",
      lastUpdatedLabel: sanitizeDisplayText(env.PRIVACY_LAST_UPDATED_LABEL),
    },
    auth: {
      passwordResetEnabled:
        env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === "true" ||
        env.PASSWORD_RESET_ENABLED === "true",
    },
    analytics: {
      enabled: isAnalyticsFlagEnabled(
        env.ANALYTICS_ENABLED ?? env.UMAMI_ENABLED
      ),
      providerName: getAnalyticsProviderName(
        env.ANALYTICS_PROVIDER_NAME ?? env.UMAMI_PROVIDER_NAME
      ),
      websiteId:
        env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID?.trim() ||
        env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() ||
        "",
      scriptUrl: sanitizeAnalyticsScriptUrl(
        env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL ?? env.NEXT_PUBLIC_UMAMI_SCRIPT_URL
      ),
    },
    features: {
      jobSearch: env.FEATURE_JOB_SEARCH !== "false",
      publicRegistration: env.ALLOW_PUBLIC_REGISTRATION !== "false",
    },
    defaults: {
      searchGoal: parsedGoal ?? "job",
    },
    observability: {
      enabled: sentryEnabled,
      sentryDsn,
      environment: sentryEnvironment,
      release: sentryRelease,
      tracesSampleRate: parseSampleRate(env.SENTRY_TRACES_SAMPLE_RATE),
    },
  };
}

function readEnvSource(): RuntimeEnvSource {
  return {
    APP_NAME: process.env.APP_NAME,
    APP_TITLE: process.env.APP_TITLE,
    APP_TITLE_SUFFIX: process.env.APP_TITLE_SUFFIX,
    APP_META_DESCRIPTION: process.env.APP_META_DESCRIPTION,
    APP_TAGLINE: process.env.APP_TAGLINE,
    APP_SOURCE_LINK_LABEL: process.env.APP_SOURCE_LINK_LABEL,
    APP_BASE_URL: process.env.APP_BASE_URL,
    COOLIFY_URL: process.env.COOLIFY_URL,
    APP_EXPORT_FILENAME_PREFIX: process.env.APP_EXPORT_FILENAME_PREFIX,
    APP_STORAGE_NAMESPACE: process.env.APP_STORAGE_NAMESPACE,
    APP_SESSION_COOKIE_NAME: process.env.APP_SESSION_COOKIE_NAME,
    APP_CALENDAR_UID_DOMAIN: process.env.APP_CALENDAR_UID_DOMAIN,
    APP_LOGO_URL: process.env.APP_LOGO_URL,
    APP_LOGO_MONOGRAM: process.env.APP_LOGO_MONOGRAM,
    APP_BRAND_COLOR: process.env.APP_BRAND_COLOR,
    COPYRIGHT_NAME: process.env.COPYRIGHT_NAME,
    PRIVACY_PROJECT_LABEL: process.env.PRIVACY_PROJECT_LABEL,
    PRIVACY_CONTROLLER_NAME: process.env.PRIVACY_CONTROLLER_NAME,
    PRIVACY_CONTACT_EMAIL: process.env.PRIVACY_CONTACT_EMAIL,
    PRIVACY_SOURCE_URL: process.env.PRIVACY_SOURCE_URL,
    PRIVACY_LAST_UPDATED_LABEL: process.env.PRIVACY_LAST_UPDATED_LABEL,
    PASSWORD_RESET_ENABLED: process.env.PASSWORD_RESET_ENABLED,
    NEXT_PUBLIC_PASSWORD_RESET_ENABLED: process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED,
    ALLOW_PUBLIC_REGISTRATION: process.env.ALLOW_PUBLIC_REGISTRATION,
    FEATURE_JOB_SEARCH: process.env.FEATURE_JOB_SEARCH,
    DEFAULT_SEARCH_GOAL: process.env.DEFAULT_SEARCH_GOAL,
    ANALYTICS_ENABLED: process.env.ANALYTICS_ENABLED,
    ANALYTICS_PROVIDER_NAME: process.env.ANALYTICS_PROVIDER_NAME,
    NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: process.env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID,
    NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL,
    UMAMI_ENABLED: process.env.UMAMI_ENABLED,
    UMAMI_PROVIDER_NAME: process.env.UMAMI_PROVIDER_NAME,
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
    NEXT_PUBLIC_UMAMI_SCRIPT_URL: process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL,
    NODE_ENV: process.env.NODE_ENV,
    SENTRY_DSN: process.env.SENTRY_DSN,
    SENTRY_ENABLED: process.env.SENTRY_ENABLED,
    SENTRY_ENVIRONMENT: process.env.SENTRY_ENVIRONMENT,
    SENTRY_RELEASE: process.env.SENTRY_RELEASE,
    SENTRY_TRACES_SAMPLE_RATE: process.env.SENTRY_TRACES_SAMPLE_RATE,
    SOURCE_COMMIT: process.env.SOURCE_COMMIT,
    COOLIFY_COMMIT: process.env.COOLIFY_COMMIT,
    GIT_SHA: process.env.GIT_SHA,
  };
}

declare global {
  // Injected by the root server layout so client components render the exact
  // same branding/config as the server, without rebuilding the app.
  var __APP_RUNTIME_CONFIG__: AppRuntimeConfig | undefined;
}

function resolveRuntimeConfig(): AppRuntimeConfig {
  if (typeof window !== "undefined" && globalThis.__APP_RUNTIME_CONFIG__) {
    return globalThis.__APP_RUNTIME_CONFIG__;
  }

  return buildRuntimeConfig(readEnvSource());
}

export const runtimeConfig: AppRuntimeConfig = resolveRuntimeConfig();

export function serializeRuntimeConfig(config: AppRuntimeConfig): string {
  return JSON.stringify(config).replace(/</g, "\\u003c");
}
