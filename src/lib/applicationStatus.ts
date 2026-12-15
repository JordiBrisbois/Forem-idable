import type { ApplicationStatus } from "@/types/application";

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  in_progress: "En cours",
  follow_up: "Relance à faire",
  interview: "Entretien",
  accepted: "Acceptée",
  rejected: "Refusée",
};

export const APPLICATION_STATUS_OPTIONS: Array<{ value: ApplicationStatus; label: string }> = (
  ["in_progress", "follow_up", "interview", "accepted", "rejected"] as const
).map((value) => ({ value, label: APPLICATION_STATUS_LABELS[value] }));

export function applicationStatusLabel(status: ApplicationStatus): string {
  return APPLICATION_STATUS_LABELS[status] ?? APPLICATION_STATUS_LABELS.in_progress;
}
