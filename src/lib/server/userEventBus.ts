import {
  attachRedisErrorHandler,
  connectRedis,
  type RedisClient,
  type RedisPurpose,
} from "@/lib/server/redisConnection";
import { logServerEvent } from "@/lib/server/observability";

export type UserEventListener<T> = (event: T) => void;

export interface UserEventBusKeys {
  registry: string;
  publisher: string;
  subscriber: string;
  promise: string;
  subscriptionCounts: string;
}

export interface UserEventBusOptions {
  /** Redis channel namespace, e.g. "messages" for `messages:user:{id}`. */
  channelPrefix: string;
  /** Log category used for invalid payloads. */
  logCategory: string;
  /** Log action prefix, e.g. "message-events". */
  logLabel: string;
  redisPurposes: {
    publisher: RedisPurpose;
    subscriber: RedisPurpose;
  };
  keys: UserEventBusKeys;
}

type Registry<T> = Map<number, Set<UserEventListener<T>>>;
type SubscriptionCounts = Map<number, number>;
type RedisClients = {
  publisher: RedisClient;
  subscriber: RedisClient;
};

const globalStore = globalThis as unknown as Record<string, unknown>;

function readState<T>(key: string): T | undefined {
  return globalStore[key] as T | undefined;
}

function writeState<T>(key: string, value: T | undefined): void {
  if (value === undefined) {
    delete globalStore[key];
  } else {
    globalStore[key] = value;
  }
}

/**
 * Builds an in-process + Redis pub/sub bus scoped per user.
 *
 * The in-process registry is the normal path in a single-instance deployment.
 * When `REDIS_URL` is configured the same bus fans out through Redis, which is
 * what makes multiple instances possible without changing any caller.
 */
export function createUserEventBus<T>(options: UserEventBusOptions) {
  const { channelPrefix, logCategory, logLabel, redisPurposes, keys } = options;

  function buildChannel(userId: number) {
    return `${channelPrefix}:user:${userId}`;
  }

  function getRegistry(): Registry<T> {
    const existing = readState<Registry<T>>(keys.registry);
    if (existing) {
      return existing;
    }

    const registry: Registry<T> = new Map();
    writeState(keys.registry, registry);
    return registry;
  }

  function getSubscriptionCounts(): SubscriptionCounts {
    const existing = readState<SubscriptionCounts>(keys.subscriptionCounts);
    if (existing) {
      return existing;
    }

    const counts: SubscriptionCounts = new Map();
    writeState(keys.subscriptionCounts, counts);
    return counts;
  }

  function dispatchLocal(userId: number, event: T) {
    const listeners = getRegistry().get(userId);
    if (!listeners?.size) {
      return;
    }

    for (const listener of listeners) {
      listener(event);
    }
  }

  async function getRedisClients(): Promise<RedisClients | null> {
    const publisher = readState<RedisClient>(keys.publisher);
    const subscriber = readState<RedisClient>(keys.subscriber);

    if (publisher?.isOpen && subscriber?.isOpen) {
      return { publisher, subscriber };
    }

    const pending = readState<Promise<RedisClients | null>>(keys.promise);
    if (pending) {
      return pending;
    }

    const promise = (async () => {
      const nextPublisher = await connectRedis(redisPurposes.publisher);
      if (!nextPublisher) {
        return null;
      }

      // A subscribed client cannot issue other commands, so the listener always
      // works on its own connection derived from the publisher.
      const nextSubscriber = nextPublisher.duplicate();
      attachRedisErrorHandler(nextSubscriber, redisPurposes.subscriber);

      try {
        await nextSubscriber.connect();
      } catch (error) {
        logServerEvent({
          category: "cache",
          action: "redis_unavailable",
          level: "warn",
          meta: {
            purpose: redisPurposes.subscriber,
            error: error instanceof Error ? error.message : String(error),
          },
        });
        return null;
      }

      writeState(keys.publisher, nextPublisher);
      writeState(keys.subscriber, nextSubscriber);

      return { publisher: nextPublisher, subscriber: nextSubscriber };
    })().finally(() => {
      writeState(keys.promise, undefined);
    });

    writeState(keys.promise, promise);
    return promise;
  }

  async function ensureRedisSubscription(userId: number): Promise<boolean> {
    const clients = await getRedisClients();
    if (!clients) {
      return false;
    }

    const subscriptionCounts = getSubscriptionCounts();
    const nextCount = (subscriptionCounts.get(userId) ?? 0) + 1;
    subscriptionCounts.set(userId, nextCount);

    if (nextCount > 1) {
      return true;
    }

    try {
      await clients.subscriber.subscribe(buildChannel(userId), (payload) => {
        try {
          const event = JSON.parse(payload) as T;
          dispatchLocal(userId, event);
        } catch (error) {
          logServerEvent({
            category: logCategory,
            action: "sse-invalid-payload",
            level: "warn",
            meta: {
              userId,
              reason: error instanceof Error ? error.message : "unknown",
            },
          });
        }
      });
      return true;
    } catch (error) {
      subscriptionCounts.delete(userId);
      logServerEvent({
        category: "redis",
        action: `${logLabel}-subscribe-fallback`,
        level: "warn",
        meta: {
          userId,
          reason: error instanceof Error ? error.message : "unknown",
        },
      });
      return false;
    }
  }

  async function releaseRedisSubscription(userId: number): Promise<void> {
    const clients = await getRedisClients();
    if (!clients) {
      return;
    }

    const subscriptionCounts = getSubscriptionCounts();
    const currentCount = subscriptionCounts.get(userId);
    if (!currentCount) {
      return;
    }

    if (currentCount > 1) {
      subscriptionCounts.set(userId, currentCount - 1);
      return;
    }

    subscriptionCounts.delete(userId);

    try {
      await clients.subscriber.unsubscribe(buildChannel(userId));
    } catch (error) {
      logServerEvent({
        category: "redis",
        action: `${logLabel}-unsubscribe-error`,
        level: "warn",
        meta: {
          userId,
          reason: error instanceof Error ? error.message : "unknown",
        },
      });
    }
  }

  function subscribe(userId: number, listener: UserEventListener<T>) {
    const registry = getRegistry();
    const listeners = registry.get(userId) ?? new Set<UserEventListener<T>>();
    listeners.add(listener);
    registry.set(userId, listeners);

    void ensureRedisSubscription(userId);

    return () => {
      const currentListeners = registry.get(userId);
      if (!currentListeners) {
        return;
      }

      currentListeners.delete(listener);
      if (currentListeners.size === 0) {
        registry.delete(userId);
      }

      void releaseRedisSubscription(userId);
    };
  }

  async function publish(userIds: number[], event: T): Promise<void> {
    const targetUserIds = [...new Set(userIds)].filter((userId) =>
      Number.isFinite(userId)
    );

    const clients = await getRedisClients();

    if (clients) {
      try {
        await Promise.all(
          targetUserIds.map((userId) =>
            clients.publisher.publish(buildChannel(userId), JSON.stringify(event))
          )
        );
        return;
      } catch (error) {
        logServerEvent({
          category: "redis",
          action: `${logLabel}-publish-fallback`,
          level: "warn",
          meta: {
            reason: error instanceof Error ? error.message : "unknown",
            userCount: targetUserIds.length,
          },
        });
      }
    }

    for (const userId of targetUserIds) {
      dispatchLocal(userId, event);
    }
  }

  return { subscribe, publish };
}
