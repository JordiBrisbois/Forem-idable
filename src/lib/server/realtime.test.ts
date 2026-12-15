import { afterEach, describe, expect, it, vi } from "vitest";

describe("realtime events", () => {
  afterEach(() => {
    globalThis.__foremRealtimeEventRegistry?.clear();
    globalThis.__foremRealtimeEventRegistry = undefined;
    globalThis.__foremRedisRealtimeEventPublisher = undefined;
    globalThis.__foremRedisRealtimeEventSubscriber = undefined;
    globalThis.__foremRedisRealtimeEventPromise = undefined;
    globalThis.__foremRedisRealtimeEventSubscriptionCounts?.clear();
    globalThis.__foremRedisRealtimeEventSubscriptionCounts = undefined;

    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("delivers an event only to the subscribed user", async () => {
    vi.stubEnv("REDIS_URL", "");
    const { publishRealtimeEvents, subscribeRealtimeEvents } =
      await import("@/lib/server/realtime");

    const listener = vi.fn();
    const unsubscribe = subscribeRealtimeEvents(7, listener);

    await publishRealtimeEvents([7], { type: "dashboard.changed", reason: "group" });
    await publishRealtimeEvents([8], { type: "applications.changed", userId: 8 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({
      type: "dashboard.changed",
      reason: "group",
    });

    unsubscribe();
  }, 20_000);
});
