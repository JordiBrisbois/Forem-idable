"use client";

import { GraduationCap, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CoachGroupSummary } from "@/types/coach";
import { groupMemberLabel } from "@/features/admin/components/adminCohortUtils";

interface AdminCohortDetailDialogProps {
  group: CoachGroupSummary | null;
  onOpenChange: (open: boolean) => void;
  onAddMember: (group: CoachGroupSummary) => void;
  onAssignCoach: (group: CoachGroupSummary) => void;
  onRemoveMember: (groupId: number, userId: number) => void;
  onRemoveCoach: (groupId: number, coachId: number) => void;
}

export function AdminCohortDetailDialog({
  group,
  onOpenChange,
  onAddMember,
  onAssignCoach,
  onRemoveMember,
  onRemoveCoach,
}: AdminCohortDetailDialogProps) {
  return (
    <Dialog open={Boolean(group)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{group?.name}</DialogTitle>
          <DialogDescription>Membres, coachs et actions de la cohorte.</DialogDescription>
        </DialogHeader>
        {group ? (
          <div className="flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-1">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">Membres ({group.members.length})</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAddMember(group)}
                >
                  <UserPlus className="size-3.5" />
                  Ajouter
                </Button>
              </div>
              {group.members.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun membre.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {group.members.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm">{groupMemberLabel(member)}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => onRemoveMember(group.id, member.id)}
                      >
                        Retirer
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">Coachs ({group.coaches.length})</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAssignCoach(group)}
                >
                  <GraduationCap className="size-3.5" />
                  Assigner
                </Button>
              </div>
              {group.coaches.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun coach.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {group.coaches.map((coach) => (
                    <li
                      key={coach.id}
                      className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm">{groupMemberLabel(coach)}</span>
                        {group.managerCoachId === coach.id ? (
                          <Badge variant="outline">Manager</Badge>
                        ) : null}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => onRemoveCoach(group.id, coach.id)}
                      >
                        Retirer
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
