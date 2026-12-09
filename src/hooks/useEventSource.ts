"use client";

import { useEffect, useEffectEvent } from "react";

interface UseEventSourceOptions<T> {
  url: string;
  enabled?: boolean;
  onEvent: (event: T) => void;
  onOpen?: (isReconnect: boolean) => void;
}

const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

/**
 * EventSource with an explicit reconnect loop.
 *
 * The browser reconnects on transient network errors, but it permanently gives
 * up (`readyState === CLOSED`, no retry) on a non-2xx response such as the 429
 * from our rate limiter. Without this loop a single 429 silently kills live
 * updates until the user reloads the page.
 */
export function useEventSource<T>({
  url,
  enabled = true,
  onEvent,
  onOpen,
}: UseEventSourceOptions<T>) {
  const handleEvent = useEffectEvent(onEvent);
  const handleOpen = useEffectEvent((isReconnect: boolean) => {
    onOpen?.(isReconnect);
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    let hasOpened = false;

    const connect = () => {
      if (disposed) {
        return;
      }

      const nextSource = new EventSource(url);
      source = nextSource;

      nextSource.onopen = () => {
        const isReconnect = hasOpened || attempt > 0;
        hasOpened = true;
        attempt = 0;
        if (!disposed) {
          handleOpen(isReconnect);
        }
      };

      nextSource.onmessage = (message) => {
        try {
          handleEvent(JSON.parse(message.data) as T);
        } catch {
          // Ignore malformed payloads and keep the stream alive.
        }
      };

      nextSource.onerror = () => {
        if (disposed) {
          return;
        }

        // While CONNECTING the browser retries on its own; only a CLOSED source
        // (refused response, auth failure, 429, …) needs a manual restart.
        if (nextSource.readyState !== EventSource.CLOSED) {
          return;
        }

        nextSource.close();
        if (source === nextSource) {
          source = null;
        }

        const delay = Math.min(
          MAX_DELAY_MS,
          BASE_DELAY_MS * 2 ** attempt
        );
        attempt += 1;
        const jitter = Math.floor(Math.random() * 500);

        reconnectTimer = window.setTimeout(connect, delay + jitter);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      source?.close();
      source = null;
    };
  }, [url, enabled]);
}
