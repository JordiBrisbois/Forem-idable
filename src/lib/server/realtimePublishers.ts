import { logServerEvent } from "@/lib/server/observability";
import { publishRealtimeEvents } from "@/lib/server/realtime";
import {
  resolveAdminIds,
  resolveAllUserIds,
  resolveBeneficiaryStaffIds,
  resolveGroupStaffIds,
  resolveStaffIds,
} from "@/lib/server/realtimeRecipients";
import type {
  AdminResource,
  DashboardChangeReason,
  RealtimeEvent,
} from "@/types/realtime";

/**
 * Publication is always best effort: a broken bus must never turn a successful
 * database mutation into an HTTP error. Callers use `void notifyX(...)`.
 */
async function safePublish(
  userIds: number[],
  event: RealtimeEvent,
  label: string
): Promise<void> {
  if (userIds.length === 0) {
    return;
  }

  try {
    await publishRealtimeEvents(userIds, event);
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "publish_failed",
      level: "warn",
      meta: {
        label,
        userCount: userIds.length,
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyDashboardChanged(
  userIds: number[],
  reason: DashboardChangeReason
): Promise<void> {
  await safePublish(userIds, { type: "dashboard.changed", reason }, "dashboard.changed");
}

/** Coaches do not see self-registered learners until a cohort assignment, but
 * admins do, so a public sign-up still refreshes the admin dashboard. */
export async function notifyAdminsDashboardChanged(
  reason: DashboardChangeReason
): Promise<void> {
  try {
    const adminIds = await resolveAdminIds();
    await safePublish(adminIds, { type: "dashboard.changed", reason }, "dashboard.changed");
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "admins.dashboard",
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyGroupChanged(
  groupId: number,
  reason: DashboardChangeReason,
  extraUserIds: number[] = []
): Promise<void> {
  try {
    const staffIds = await resolveGroupStaffIds(groupId);
    await safePublish(
      [...staffIds, ...extraUserIds],
      { type: "dashboard.changed", reason },
      "dashboard.changed"
    );
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "group",
        groupId,
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyBeneficiaryChanged(
  userId: number,
  reason: DashboardChangeReason
): Promise<void> {
  try {
    const staffIds = await resolveBeneficiaryStaffIds(userId);
    await Promise.all([
      safePublish(staffIds, { type: "dashboard.changed", reason }, "dashboard.changed"),
      safePublish([userId], { type: "applications.changed", userId }, "applications.changed"),
    ]);
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "beneficiary",
        userId,
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyCoachingSettingsChanged(): Promise<void> {
  try {
    const staffIds = await resolveStaffIds();
    await safePublish(staffIds, { type: "coaching.settings.changed" }, "coaching.settings.changed");
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "coaching.settings",
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyAdminResourceChanged(resource: AdminResource): Promise<void> {
  try {
    const adminIds = await resolveAdminIds();
    await safePublish(
      adminIds,
      { type: "admin.resources.changed", resource },
      "admin.resources.changed"
    );
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: `admin.${resource}`,
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyScoutJobChanged(userId: number): Promise<void> {
  await safePublish([userId], { type: "scout.jobs.changed", userId }, "scout.jobs.changed");
}

export async function notifyScoutCompaniesChanged(): Promise<void> {
  try {
    const userIds = await resolveAllUserIds();
    await safePublish(userIds, { type: "scout.companies.changed" }, "scout.companies.changed");
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "scout.companies",
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifyStatsChanged(): Promise<void> {
  try {
    const adminIds = await resolveAdminIds();
    await safePublish(adminIds, { type: "stats.changed" }, "stats.changed");
  } catch (error) {
    logServerEvent({
      category: "realtime",
      action: "resolve_recipients_failed",
      level: "warn",
      meta: {
        label: "stats",
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export async function notifySessionChanged(userId: number): Promise<void> {
  await safePublish([userId], { type: "session.changed" }, "session.changed");
}
