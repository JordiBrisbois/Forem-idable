type UnknownRecord = Record<string, unknown>;

/**
 * Removes the fields that are most likely to carry personal data from a Sentry
 * event. The SDK's dataCollection options already disable user info, cookies,
 * headers, bodies and query params; this is the last line of defence for
 * integrations that still attach them.
 */
export function scrubSentryEvent<T>(event: T): T {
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
    if (typeof entry.url === "string") {
      entry.url = entry.url.split("?")[0];
    }
  }

  return event;
}
