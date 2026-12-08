import { CoachGroupMember } from "@/types/coach";

export function groupMemberLabel(entry: CoachGroupMember): string {
  return `${entry.firstName} ${entry.lastName}`.trim() || entry.email;
}
