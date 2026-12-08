"use client";

import { useCallback, useMemo } from "react";
import {
  countClosedApplications,
  countUpcomingInterviews,
  getApplicationsDueSummary,
  getLatestSharedCoachNoteAt,
  isApplicationFollowUpDue,
} from "@/features/applications/utils";
import {
  markCoachNoteView,
  useCoachNoteViews,
} from "@/features/applications/coachNoteViews";
import { JobApplication } from "@/types/application";

interface UseApplicationsInsightsOptions {
  applications: JobApplication[];
  userId?: number;
}

export function useApplicationsInsights({
  applications,
  userId,
}: UseApplicationsInsightsOptions) {
  const coachNoteViews = useCoachNoteViews(userId);
  const now = useMemo(() => new Date(), []);

  const hasUnreadCoachUpdate = useCallback(
    (application: JobApplication) => {
      const latestSharedNoteAt = getLatestSharedCoachNoteAt(application);
      if (!latestSharedNoteAt) return false;
      const seenAt = coachNoteViews[application.job.id];
      if (!seenAt) return true;
      return new Date(latestSharedNoteAt).getTime() > new Date(seenAt).getTime();
    },
    [coachNoteViews]
  );

  const dueCount = useMemo(
    () => applications.filter((entry) => isApplicationFollowUpDue(entry)).length,
    [applications]
  );
  const dueSummary = useMemo(() => getApplicationsDueSummary(applications), [applications]);
  const upcomingInterviewCount = useMemo(
    () => countUpcomingInterviews(applications, now),
    [applications, now]
  );
  const closedCount = useMemo(() => countClosedApplications(applications), [applications]);
  const unreadCoachUpdateCount = useMemo(
    () => applications.filter((entry) => hasUnreadCoachUpdate(entry)).length,
    [applications, hasUnreadCoachUpdate]
  );
  const hasCoachContext = useMemo(
    () => applications.some((entry) => (entry.sharedCoachNotes?.length ?? 0) > 0),
    [applications]
  );

  const markCoachUpdateSeen = useCallback(
    (application: JobApplication | null) => {
      if (!application) return;
      markCoachNoteView(userId, application.job.id, getLatestSharedCoachNoteAt(application));
    },
    [userId]
  );

  return {
    now,
    hasUnreadCoachUpdate,
    dueCount,
    dueSummary,
    upcomingInterviewCount,
    closedCount,
    unreadCoachUpdateCount,
    hasCoachContext,
    markCoachUpdateSeen,
  };
}
