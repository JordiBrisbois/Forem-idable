export const REQUEST_ID_HEADER = "x-request-id";

const VALID_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/**
 * Accepts only a bounded, header-safe identifier from an upstream proxy.
 * Anything else (blank, oversized, spaces/control characters, separators that
 * could be smuggled into logs or headers) is replaced with a fresh UUID.
 */
export function resolveRequestId(value?: string | null): string {
  const candidate = value?.trim() ?? "";
  return VALID_REQUEST_ID.test(candidate) ? candidate : crypto.randomUUID();
}
