import { z } from "zod";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const optionalNumber = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed.length === 0) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : value;
  },
  z.number().int().positive().optional()
);

const optionalSampleRate = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed.length === 0) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : value;
  },
  z.number().min(0).max(1).optional()
);

const booleanFlag = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  return value.trim().toLowerCase() === "true";
}, z.boolean().optional());

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const BETTER_AUTH_SECRET_MIN_LENGTH = 32;

const baseServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL est requis (connexion PostgreSQL)"),
  DB_SSL_MODE: optionalString,
  DB_SSL_CA_PEM: optionalString,
  DB_SSL_CA_BASE64: optionalString,
  DB_SLOW_QUERY_MS: optionalNumber,

  /** Public origin used by CSRF checks, Better Auth and email links. */
  APP_BASE_URL: optionalString,

  REDIS_URL: optionalString,
  RATE_LIMIT_MEMORY_MAX_ENTRIES: optionalNumber,
  SERVER_TIMING_LOGS: optionalString,
  SERVER_AUDIT_LOGS: optionalString,

  // Observability (optional). Runtime DSN/enable flags drive the SDK at boot;
  // the build-time names are only used by the source-map upload plugin.
  SENTRY_DSN: optionalString,
  SENTRY_ENABLED: optionalString,
  SENTRY_ENVIRONMENT: optionalString,
  SENTRY_RELEASE: optionalString,
  SENTRY_TRACES_SAMPLE_RATE: optionalSampleRate,
  SENTRY_URL: optionalString,
  SENTRY_ORG: optionalString,
  SENTRY_PROJECT: optionalString,
  SENTRY_AUTH_TOKEN: optionalString,

  AUDIT_HASH_SECRET: z
    .string()
    .min(8, "AUDIT_HASH_SECRET est requis (min 8 caractères, idéalement 32 octets hex)"),

  /** Signing secret for Better Auth session tokens (required, 32+ chars, in production). */
  BETTER_AUTH_SECRET: optionalString,

  SCOUT_WORKER_ENABLED: optionalString,

  PASSWORD_RESET_ENABLED: booleanFlag,
  RESEND_API_KEY: optionalString,
  RESEND_FROM_EMAIL: optionalString,
  RESEND_REPLY_TO: optionalString,

  ADZUNA_ENABLED: booleanFlag,
  ADZUNA_APP_ID: optionalString,
  ADZUNA_APP_KEY: optionalString,
  ADZUNA_COUNTRY: optionalString,

  CV_AI_ENABLED: booleanFlag,
  CV_AI_API_KEY: optionalString,
  CV_AI_BASE_URL: optionalString,
  CV_AI_MODEL: optionalString,
  CV_AI_DAILY_LIMIT: optionalNumber,
  CV_AI_MONTHLY_LIMIT: optionalNumber,
  CV_AI_TIMEOUT_MS: optionalNumber,
  CV_AI_MAX_CV_CHARS: optionalNumber,

  PASSWORD_RESET_RETENTION_DAYS: optionalNumber,
  SEARCH_HISTORY_RETENTION_DAYS: optionalNumber,
  DATA_EXPORT_RETENTION_DAYS: optionalNumber,
  MESSAGE_RETENTION_MONTHS: optionalNumber,
  AUDIT_LOG_RETENTION_MONTHS: optionalNumber,
});

/**
 * Production-only requirements are enforced here rather than in each consumer so
 * a misconfigured deployment fails at boot with one readable error instead of
 * throwing lazily on the first auth request.
 */
export const serverEnvSchema = baseServerEnvSchema.superRefine((env, ctx) => {
  if (env.APP_BASE_URL && !isHttpUrl(env.APP_BASE_URL)) {
    ctx.addIssue({
      code: "custom",
      path: ["APP_BASE_URL"],
      message: "APP_BASE_URL doit être une URL absolue http(s)",
    });
  }

  if (env.NODE_ENV !== "production") {
    return;
  }

  if (!env.APP_BASE_URL) {
    ctx.addIssue({
      code: "custom",
      path: ["APP_BASE_URL"],
      message: "APP_BASE_URL est requis en production (origine publique de l'application)",
    });
  }

  if (
    !env.BETTER_AUTH_SECRET ||
    env.BETTER_AUTH_SECRET.length < BETTER_AUTH_SECRET_MIN_LENGTH
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["BETTER_AUTH_SECRET"],
      message: `BETTER_AUTH_SECRET est requis en production (${BETTER_AUTH_SECRET_MIN_LENGTH} caractères minimum)`,
    });
  }
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(env: NodeJS.ProcessEnv = process.env) {
  return serverEnvSchema.safeParse(env);
}

let hasAsserted = false;

/**
 * Fail-fast validation of server configuration. Called from instrumentation at
 * server boot (never during `next build`) so misconfiguration surfaces early
 * instead of silently falling back to neutral defaults.
 */
export function assertServerEnv(env: NodeJS.ProcessEnv = process.env) {
  if (hasAsserted) return;

  const result = serverEnvSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(racine)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Configuration d'environnement invalide:\n${issues}`);
  }

  hasAsserted = true;
}
