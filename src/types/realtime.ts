export type DashboardChangeReason =
  | "group"
  | "member"
  | "application"
  | "user"
  | "role";

export type AdminResource =
  | "api-keys"
  | "featured-searches"
  | "deletion-requests"
  | "legal-holds"
  | "disclosure-logs"
  | "audit-logs"
  | "ai";

/**
 * Business events pushed to authenticated clients over
 * GET /api/realtime/stream. They carry no payload beyond what the client needs
 * to invalidate the right React Query key: the data itself is always refetched
 * through the regular API, so the server stays the single source of truth.
 */
export type RealtimeEvent =
  | {
      type: "stream.connected";
      connectedAt: string;
    }
  | {
      type: "dashboard.changed";
      reason: DashboardChangeReason;
    }
  | {
      type: "applications.changed";
      userId: number;
    }
  | {
      type: "coaching.settings.changed";
    }
  | {
      type: "admin.resources.changed";
      resource: AdminResource;
    }
  | {
      type: "scout.jobs.changed";
      userId: number;
    }
  | {
      type: "scout.companies.changed";
    }
  | {
      type: "stats.changed";
    }
  | {
      type: "session.changed";
    };

export type RealtimeEventListener = (event: RealtimeEvent) => void;
