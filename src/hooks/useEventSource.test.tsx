import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEventSource } from "@/hooks/useEventSource";

class MockEventSource {
  static CLOSED = 2;
  static CONNECTING = 0;
  static OPEN = 1;
  static instances: MockEventSource[] = [];

  url: string;
  readyState = MockEventSource.CONNECTING;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }
}

describe("useEventSource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reopens a stream that the browser gave up on and reports the reconnect", () => {
    const onEvent = vi.fn();
    const onOpen = vi.fn();

    const { unmount } = renderHook(() =>
      useEventSource({ url: "/api/realtime/stream", onEvent, onOpen })
    );

    expect(MockEventSource.instances).toHaveLength(1);

    act(() => {
      MockEventSource.instances[0]?.onopen?.();
    });
    expect(onOpen).toHaveBeenLastCalledWith(false);

    act(() => {
      const source = MockEventSource.instances[0];
      source.readyState = MockEventSource.CLOSED;
      source.onerror?.();
    });

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    expect(MockEventSource.instances).toHaveLength(2);

    act(() => {
      MockEventSource.instances[1]?.onopen?.();
    });
    expect(onOpen).toHaveBeenLastCalledWith(true);

    unmount();
  });

  it("parses JSON payloads and ignores malformed ones", () => {
    const onEvent = vi.fn();

    const { unmount } = renderHook(() =>
      useEventSource({ url: "/api/realtime/stream", onEvent })
    );

    act(() => {
      MockEventSource.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: "stats.changed" }),
      } as MessageEvent);
      MockEventSource.instances[0]?.onmessage?.({ data: "not json" } as MessageEvent);
    });

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith({ type: "stats.changed" });

    unmount();
  });
});
