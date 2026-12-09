import { createUserEventBus } from "@/lib/server/userEventBus";
import type { RealtimeEvent } from "@/types/realtime";

const bus = createUserEventBus<RealtimeEvent>({
  channelPrefix: "realtime",
  logCategory: "realtime",
  logLabel: "realtime-events",
  redisPurposes: {
    publisher: "realtime-events",
    subscriber: "realtime-events-subscriber",
  },
  keys: {
    registry: "__foremRealtimeEventRegistry",
    publisher: "__foremRedisRealtimeEventPublisher",
    subscriber: "__foremRedisRealtimeEventSubscriber",
    promise: "__foremRedisRealtimeEventPromise",
    subscriptionCounts: "__foremRedisRealtimeEventSubscriptionCounts",
  },
});

declare global {
  var __foremRealtimeEventRegistry: Map<number, Set<(event: RealtimeEvent) => void>> | undefined;
  var __foremRedisRealtimeEventPublisher: unknown;
  var __foremRedisRealtimeEventSubscriber: unknown;
  var __foremRedisRealtimeEventPromise: unknown;
  var __foremRedisRealtimeEventSubscriptionCounts: Map<number, number> | undefined;
}

export function subscribeRealtimeEvents(
  userId: number,
  listener: (event: RealtimeEvent) => void
) {
  return bus.subscribe(userId, listener);
}

export async function publishRealtimeEvents(userIds: number[], event: RealtimeEvent) {
  await bus.publish(userIds, event);
}
