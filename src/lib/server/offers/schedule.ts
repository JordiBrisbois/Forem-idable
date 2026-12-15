const MINUTE_MS = 60 * 1000;
const RETRY_RESET_BUFFER_MS = 5 * MINUTE_MS;

/**
 * Next run Aligned on a daily anchor (default 00:05 UTC, right after the ODWB
 * dataset counter resets) and repeated every `intervalMs`.
 *
 * Syncing shortly after the reset matters: the dataset cap is shared by every
 * consumer, so it is empty then and a ~250-call pass is certain to fit. A sync
 * that drifts to mid-day competes with everyone else.
 */
export function nextRunAfter(
  now: Date,
  intervalMs: number,
  anchorUtcHour = 0,
  anchorUtcMinute = 5,
): Date {
  const period = Math.max(intervalMs, MINUTE_MS);
  const anchor = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    anchorUtcHour,
    anchorUtcMinute,
    0,
    0,
  );

  let next = anchor;
  while (next <= now.getTime()) {
    next += period;
  }

  return new Date(next);
}

/**
 * Delay before retrying a failed sync. A rate-limited upstream reports when its
 * counter resets: wait until then (plus a short buffer) instead of polling an
 * exhausted shared quota every few minutes. Falls back to `fallbackMs`.
 */
export function retryDelayFor(now: Date, retryAt: Date | undefined, fallbackMs: number): number {
  if (!retryAt) return fallbackMs;

  const resetAt = retryAt.getTime();
  if (!Number.isFinite(resetAt)) return fallbackMs;

  const delay = resetAt + RETRY_RESET_BUFFER_MS - now.getTime();
  return delay > 0 ? delay : fallbackMs;
}
