"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useEventSource } from "@/hooks/useEventSource";
import { queryKeys } from "@/lib/queryKeys";
import type { AdminResource, RealtimeEvent } from "@/types/realtime";

const ADMIN_RESOURCE_QUERIES: Record<AdminResource, readonly unknown[]> = {
  "api-keys": queryKeys.admin.apiKeys,
  "featured-searches": queryKeys.admin.featuredSearches,
  "deletion-requests": queryKeys.admin.deletionRequests,
  "legal-holds": queryKeys.admin.legalHolds,
  "disclosure-logs": queryKeys.admin.disclosureLogs,
  "audit-logs": queryKeys.admin.auditLogs,
  ai: queryKeys.admin.ai,
};

const INVALIDATION_DEBOUNCE_MS = 400;

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { user, refresh } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const timersRef = useRef(new Map<string, number>());

  const schedule = useCallback((slot: string, run: () => void) => {
    const timers = timersRef.current;
    const existing = timers.get(slot);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }

    timers.set(
      slot,
      window.setTimeout(() => {
        timers.delete(slot);
        run();
      }, INVALIDATION_DEBOUNCE_MS),
    );
  }, []);

  const invalidate = useCallback(
    (queryKey: readonly unknown[]) => {
      void queryClient.invalidateQueries({ queryKey });
    },
    [queryClient],
  );

  const onEvent = useCallback(
    (event: RealtimeEvent) => {
      switch (event.type) {
        case "dashboard.changed":
          schedule("dashboard", () => invalidate(queryKeys.dashboard));
          break;

        case "applications.changed":
          if (user?.id === event.userId) {
            schedule(`applications:${event.userId}`, () =>
              invalidate(queryKeys.applications(event.userId)),
            );
          }
          break;

        case "coaching.settings.changed":
          schedule("coaching", () => {
            invalidate(queryKeys.coachingAll);
            invalidate(queryKeys.adminCoachingAll);
            router.refresh();
          });
          break;

        case "admin.resources.changed":
          schedule(`admin:${event.resource}`, () =>
            invalidate(ADMIN_RESOURCE_QUERIES[event.resource]),
          );
          break;

        case "scout.jobs.changed":
          if (user?.id === event.userId) {
            schedule("scout.jobs", () => {
              invalidate(queryKeys.scout.jobs);
              invalidate(queryKeys.scout.jobAll);
            });
          }
          break;

        case "scout.companies.changed":
          schedule("scout.companies", () => invalidate(queryKeys.scout.companiesAll));
          break;

        case "stats.changed":
          schedule("stats", () => router.refresh());
          break;

        case "session.changed":
          // A demoted coach must not keep rendering the cached staff dashboard.
          queryClient.removeQueries({ queryKey: queryKeys.dashboard });
          void refresh();
          break;

        case "stream.connected":
          break;
      }
    },
    [invalidate, queryClient, refresh, router, schedule, user?.id],
  );

  useEventSource<RealtimeEvent>({
    url: "/api/realtime/stream",
    enabled: Boolean(user),
    onEvent,
    onOpen: (isReconnect) => {
      if (!isReconnect) {
        return;
      }

      // Events published while the connection was down are not replayed, so a
      // reconnect invalidates the base queries once to catch up.
      invalidate(queryKeys.dashboard);
      invalidate(queryKeys.applicationsAll);
      invalidate(queryKeys.coachingAll);
      invalidate(queryKeys.adminCoachingAll);
      invalidate(queryKeys.adminAll);
      invalidate(queryKeys.scoutAll);
    },
  });

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return <>{children}</>;
}
