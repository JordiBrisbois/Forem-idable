"use client";

import { canCoach } from "@/lib/authz";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { UserPickerDialog } from "@/components/coach/UserPickerDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminCohorts } from "@/features/admin/useAdminCohorts";
import { AdminCohortsTable } from "@/features/admin/components/AdminCohortsTable";
import { AdminCohortDetailDialog } from "@/features/admin/components/AdminCohortDetailDialog";
import { AdminCohortCreateDialog } from "@/features/admin/components/AdminCohortCreateDialog";
import { AdminCohortMemberDialog } from "@/features/admin/components/AdminCohortMemberDialog";
import { AdminCohortConfirmDialogs } from "@/features/admin/components/AdminCohortConfirmDialogs";
import { labels } from "@/features/labels";
import { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

interface AdminCohortsSectionProps {
  groups: CoachGroupSummary[];
  users: CoachUserSummary[];
  isLoading: boolean;
  onRefresh: () => Promise<void> | void;
}

export function AdminCohortsSection({
  groups,
  users,
  isLoading,
  onRefresh,
}: AdminCohortsSectionProps) {
  const cohorts = useAdminCohorts({ refresh: onRefresh });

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
    <Card id="cohortes" className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">{labels.cohortPlural}</CardTitle>
            <CardDescription>
              Créez des {labels.cohortPlural.toLowerCase()} et ajoutez-y des{" "}
              {labels.beneficiaryPlural.toLowerCase()} et des {labels.coachPlural.toLowerCase()}.
            </CardDescription>
          </div>
          <Button type="button" onClick={() => setIsCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Créer une cohorte
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <p className="p-5 text-sm text-muted-foreground">Chargement…</p>
        ) : groups.length === 0 ? (
          <div className="p-5">
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              Aucune cohorte pour l’instant. Créez la première pour commencer.
            </div>
          </div>
        ) : (
          <AdminCohortsTable
            groups={groups}
            onOpenDetail={setDetailGroup}
            onOpenMember={setMemberGroup}
            onOpenCoach={setCoachGroup}
            onOpenArchive={setArchiveTarget}
            onOpenDelete={setDeleteTarget}
          />
        )}
      </CardContent>

      <AdminCohortDetailDialog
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
        onRemoveMember={(groupId, userId) => void cohorts.removeMember(groupId, userId)}
        onRemoveCoach={(groupId, coachId) => void cohorts.removeCoach(groupId, coachId)}
      />

      <AdminCohortCreateDialog
        open={isCreateOpen}
        isCreating={cohorts.isCreatingCohort}
        onOpenChange={setIsCreateOpen}
        onCreate={cohorts.createCohort}
      />

      <AdminCohortMemberDialog
        group={memberGroup}
        beneficiaries={beneficiaries}
        isCreatingBeneficiary={cohorts.isCreatingBeneficiary}
        onOpenChange={(open) => !open && setMemberGroup(null)}
        onAddExisting={(groupId, userId) => cohorts.addMember(groupId, userId)}
        onCreateAndAdd={cohorts.createAndAddBeneficiary}
      />

      <UserPickerDialog
        open={Boolean(coachGroup)}
        onOpenChange={(open) => !open && setCoachGroup(null)}
        title="Assigner un coach"
        description={coachGroup ? `Cohorte : ${coachGroup.name}` : ""}
        users={coachCandidates}
        onSelect={(entry) => {
          if (!coachGroup) return;
          void cohorts.assignCoach(coachGroup.id, entry.id);
        }}
      />

      <AdminCohortConfirmDialogs
        archiveTarget={archiveTarget}
        deleteTarget={deleteTarget}
        onArchiveTargetChange={setArchiveTarget}
        onDeleteTargetChange={setDeleteTarget}
        onArchive={cohorts.archiveCohort}
        onDelete={cohorts.deleteCohort}
      />
    </Card>
  );
}
