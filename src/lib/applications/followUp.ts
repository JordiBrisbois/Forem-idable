import type { ApplicationStatus, JobApplication } from "@/types/application";

export function isFollowUpPending(status: ApplicationStatus): boolean {
  return status === "in_progress" || status === "follow_up";
}

export function isFollowUpEnabled(application: Pick<JobApplication, "followUpEnabled">): boolean {
  return application.followUpEnabled !== false;
}

export function isApplicationFollowUpDue(
  application: Pick<JobApplication, "status" | "followUpDueAt" | "followUpEnabled">,
  now: Date = new Date(),
): boolean {
  const due = new Date(application.followUpDueAt).getTime();
  return (
    isFollowUpPending(application.status) &&
    isFollowUpEnabled(application) &&
    Number.isFinite(due) &&
    due <= now.getTime()
  );
}
