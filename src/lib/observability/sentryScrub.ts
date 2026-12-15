type UnknownRecord = Record<string, unknown>;

const SECRET_SEGMENT_PREFIXES = ["frmcal_", "frm_live_", "eyJ"];
const LONG_OPAQUE_SEGMENT = /^[A-Za-z0-9_-]{32,}$/;
const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_VALUE_PATTERNS = [
  /^eyJ[A-Za-z0-9_-]{10,}/,
  /^frm_live_/,
  /^frmcal_/,
  /^Bearer /i,
];
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SENSITIVE_KEY_PATTERN = new RegExp(
  [
    "password",
    "token",
    "secret",
    "apikey",
    "api_key",
    "authorization",
    "cookie",
    "email",
    "query_string",
    "username",
    "ip_address",
  ].join("|"),
  "i"
);

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function redactSegment(segment: string): string {
  if (!segment) return segment;
  const decoded = safeDecode(segment);
  if (
    UUID_SEGMENT.test(decoded) ||
    SECRET_SEGMENT_PREFIXES.some((prefix) => decoded.startsWith(prefix)) ||
    LONG_OPAQUE_SEGMENT.test(decoded)
  ) {
    return "[param]";
  }
  return segment;
}

function scrubUrl(raw: string): string {
  const withoutQueryOrHash = raw.split(/[?#]/)[0] ?? "";
  return withoutQueryOrHash.split("/").map(redactSegment).join("/");
}

function scrubString(value: string): string {
  if (SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(value))) {
    return "[redacted]";
  }
  return value.replace(EMAIL_PATTERN, "[email]");
}

function scrubValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return scrubString(value);
  if (Array.isArray(value)) return value.map((entry) => scrubValue(entry, seen));
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return "[circular]";

  seen.add(value);
  const record = value as UnknownRecord;
  for (const key of Object.keys(record)) {
    const entry = record[key];
    if (
      SENSITIVE_KEY_PATTERN.test(key) ||
      key.toLowerCase() === "vars" ||
      key.toLowerCase() === "user-agent" ||
      key.toLowerCase() === "useragent"
    ) {
      delete record[key];
      continue;
    }
    if (key.toLowerCase() === "url" && typeof entry === "string") {
      record[key] = scrubUrl(entry);
      continue;
    }
    record[key] = scrubValue(entry, seen);
  }
  return record;
}

/**
 * Removes the fields that are most likely to carry personal data from a Sentry
 * event. The SDK's dataCollection options already disable user info, cookies,
 * headers, bodies and query params; this is the last line of defence for
 * integrations that still attach them.
 */
export function scrubSentryEvent<T>(event: T): T {
  if (!event || typeof event !== "object") return event;
  const record = event as UnknownRecord;

  const user = record.user;
  if (user && typeof user === "object") {
    const entry = user as UnknownRecord;
    delete entry.email;
    delete entry.username;
    delete entry.name;
    delete entry.ip_address;
  }

  const request = record.request;
  if (request && typeof request === "object") {
    const entry = request as UnknownRecord;
    delete entry.cookies;
    delete entry.headers;
    delete entry.data;
    delete entry.query_string;
    delete entry.env;
    if (typeof entry.url === "string") {
      entry.url = scrubUrl(entry.url);
    }
  }

  scrubValue(record, new WeakSet<object>());
  return event;
}
