"use client";

import { useEventSource } from "@/hooks/useEventSource";
import { MessageStreamEvent } from "@/types/messaging";

export function useMessagesStream({
  enabled,
  onEvent,
  onOpen,
}: {
  enabled: boolean;
  onEvent: (event: MessageStreamEvent) => void;
  onOpen?: (isReconnect: boolean) => void;
}) {
  useEventSource<MessageStreamEvent>({
    url: "/api/messages/stream",
    enabled,
    onEvent,
    onOpen,
  });
}
