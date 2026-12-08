"use client";

import { canCoach } from "@/lib/authz";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { UserPickerDialog } from "@/components/coach/UserPickerDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminClasses } from "@/features/admin/useAdminClasses";
import { AdminClassesTable } from "@/features/admin/components/AdminClassesTable";
import { AdminClassDetailDialog } from "@/features/admin/components/AdminClassDetailDialog";
import { AdminClassCreateDialog } from "@/features/admin/components/AdminClassCreateDialog";
import { AdminClassMemberDialog } from "@/features/admin/components/AdminClassMemberDialog";
import { AdminClassConfirmDialogs } from "@/features/admin/components/AdminClassConfirmDialogs";
import { labels } from "@/features/labels";
import { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

interface AdminClassesSectionProps {
  groups: CoachGroupSummary[];
  users: CoachUserSummary[];
  isLoading: boolean;
  onRefresh: () => Promise<void> | void;
}

export function AdminClassesSection({
  groups,
  users,
  isLoading,
  onRefresh,
}: AdminClassesSectionProps) {
  const classes = useAdminClasses({ refresh: onRefresh });

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [memberGroup, setMemberGroup] = useState<CoachGroupSummary | null>(null);
  const [coachGroup, setCoachGroup] = useState<CoachGroupSummary | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CoachGroupSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoachGroupSummary | null>(null);
  const [detailGroup, setDetailGroup] = useState<CoachGroupSummary | null>(null);

  const beneficiaries = useMemo(
    () => users.filter((entry) => entry.role === "user"),
    [users]
  );

  const assignableCoaches = useMemo(() => users.filter((entry) => canCoach(entry.role)), [users]);

  const coachCandidates = useMemo(() => {
    if (!coachGroup) return [];
    const existing = new Set(coachGroup.coaches.map((coach) => coach.id));
    return assignableCoaches.filter((entry) => !existing.has(entry.id));
  }, [assignableCoaches, coachGroup]);

  return (
    <Card id="classes" className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">Groupes</CardTitle>
            <CardDescription>
              Créez des {labels.classPlural.toLowerCase()} et ajoutez-y des{" "}
              {labels.beneficiaryPlural.toLowerCase()} et des {labels.coachPlural.toLowerCase()}.
            </CardDescription>
          </div>
          <Button type="button" onClick={() => setIsCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Créer une classe
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <p className="p-5 text-sm text-muted-foreground">Chargement…</p>
        ) : groups.length === 0 ? (
          <div className="p-5">
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              Aucun groupe pour l’instant. Créez le premier pour commencer.
            </div>
          </div>
        ) : (
          <AdminClassesTable
            groups={groups}
            onOpenDetail={setDetailGroup}
            onOpenMember={setMemberGroup}
            onOpenCoach={setCoachGroup}
            onOpenArchive={setArchiveTarget}
            onOpenDelete={setDeleteTarget}
          />
        )}
      </CardContent>

      <AdminClassDetailDialog
        group={detailGroup}
        onOpenChange={(open) => !open && setDetailGroup(null)}
        onAddMember={(group) => {
          setMemberGroup(group);
          setDetailGroup(null);
        }}
        onAssignCoach={(group) => {
          setCoachGroup(group);
          setDetailGroup(null);
        }}
        onRemoveMember={(groupId, userId) => void classes.removeMember(groupId, userId)}
        onRemoveCoach={(groupId, coachId) => void classes.removeCoach(groupId, coachId)}
      />

      <AdminClassCreateDialog
        open={isCreateOpen}
        isCreating={classes.isCreatingClass}
        onOpenChange={setIsCreateOpen}
        onCreate={classes.createClass}
      />

      <AdminClassMemberDialog
        group={memberGroup}
        beneficiaries={beneficiaries}
        isCreatingBeneficiary={classes.isCreatingBeneficiary}
        onOpenChange={(open) => !open && setMemberGroup(null)}
        onAddExisting={(groupId, userId) => classes.addMember(groupId, userId)}
        onCreateAndAdd={classes.createAndAddBeneficiary}
      />

      <UserPickerDialog
        open={Boolean(coachGroup)}
        onOpenChange={(open) => !open && setCoachGroup(null)}
        title="Assigner un coach"
        description={coachGroup ? `Classe : ${coachGroup.name}` : ""}
        users={coachCandidates}
        onSelect={(entry) => {
          if (!coachGroup) return;
          void classes.assignCoach(coachGroup.id, entry.id);
        }}
      />

      <AdminClassConfirmDialogs
        archiveTarget={archiveTarget}
        deleteTarget={deleteTarget}
        onArchiveTargetChange={setArchiveTarget}
        onDeleteTargetChange={setDeleteTarget}
        onArchive={classes.archiveClass}
        onDelete={classes.deleteClass}
      />
    </Card>
  );
}
