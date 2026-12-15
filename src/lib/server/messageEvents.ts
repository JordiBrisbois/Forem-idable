import { db, ensureDatabase } from "@/lib/server/db";
import { loadActiveConversationParticipantIds } from "@/lib/server/messaging.data";
import { createUserEventBus } from "@/lib/server/userEventBus";
import { MessageStreamEvent } from "@/types/messaging";

type MessageEventListener = (event: MessageStreamEvent) => void;
type MessageEventRegistry = Map<number, Set<MessageEventListener>>;
type MessageEventSubscriptionCounts = Map<number, number>;

declare global {
  // Kept as real globals because the test suite resets them by name between
  // cases; the generic bus reads and writes them through its key config.
  var __foremMessageEventRegistry: MessageEventRegistry | undefined;
  var __foremRedisMessageEventPublisher: unknown;
  var __foremRedisMessageEventSubscriber: unknown;
  var __foremRedisMessageEventPromise: unknown;
  var __foremRedisMessageEventSubscriptionCounts: MessageEventSubscriptionCounts | undefined;
}

const bus = createUserEventBus<MessageStreamEvent>({
  channelPrefix: "messages",
  logCategory: "messages",
  logLabel: "message-events",
  redisPurposes: {
    publisher: "message-events",
    subscriber: "message-events-subscriber",
  },
  keys: {
    registry: "__foremMessageEventRegistry",
    publisher: "__foremRedisMessageEventPublisher",
    subscriber: "__foremRedisMessageEventSubscriber",
    promise: "__foremRedisMessageEventPromise",
    subscriptionCounts: "__foremRedisMessageEventSubscriptionCounts",
  },
});

export function subscribeMessageEvents(userId: number, listener: MessageEventListener) {
  return bus.subscribe(userId, listener);
}

export async function publishMessageEvent(userIds: number[], event: MessageStreamEvent) {
  await bus.publish(userIds, event);
}

export async function publishConversationEvent(
  conversationId: number,
  event: MessageStreamEvent,
  options?: { excludeUserIds?: number[] },
) {
  await ensureDatabase();

  const participantIds = await loadActiveConversationParticipantIds(db, conversationId);
  const excluded = new Set(options?.excludeUserIds ?? []);
  await bus.publish(
    participantIds.filter((userId) => !excluded.has(userId)),
    event,
  );
}
