"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { canCoach, isAdmin } from "@/lib/authz";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CoachCohortCoachesCard } from "@/features/coach/components/cohorts/CoachCohortCoachesCard";
import { CoachCohortDetailHeader } from "@/features/coach/components/cohorts/CoachCohortDetailHeader";
import { CoachCohortMembersCard } from "@/features/coach/components/cohorts/CoachCohortMembersCard";
import { CoachCohortStats } from "@/features/coach/components/cohorts/CoachCohortStats";
import { CoachDialogs } from "@/features/coach/components/CoachDialogs";
import { useCoachPageState } from "@/features/coach/useCoachPageState";
import { useCoachingVocabulary } from "@/features/coach/hooks/useCoachingVocabulary";

export default function CoachCohortPage() {
  const params = useParams<{ id: string }>();
  const page = useCoachPageState();
  const { stages } = useCoachingVocabulary();
  const groupId = Number(params.id);
  const group = page.dashboard?.groups.find((entry) => entry.id === groupId) ?? null;

  if (page.isAuthLoading || page.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (!page.user || !canCoach(page.user.role)) {
    return (
      <Card className="mx-auto max-w-3xl">
        <CardContent className="p-8">
          <h1 className="text-2xl font-black tracking-tight">Accès réservé</h1>
          <p className="mt-2 text-muted-foreground">
            Cet espace est réservé aux comptes coach et admin.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!group) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <Button asChild variant="ghost" className="w-fit gap-2">
          <Link href="/coach?section=cohorts">
            <ArrowLeft className="size-4" />
            Retour aux cohortes
          </Link>
        </Button>
        <Card>
          <CardContent className="p-8 text-sm text-muted-foreground">
            Cohorte introuvable ou hors de votre périmètre.
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentUser = page.user;
  const canManage = isAdmin(currentUser.role)
    ? true
    : group.coaches.some((coach) => coach.id === currentUser.id);

  const members = group.members
    .map((member) => page.dashboard?.users.find((entry) => entry.id === member.id))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const stageLabels = Object.fromEntries(stages.map((stage) => [stage.key, stage.label]));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 animate-in fade-in duration-500">
      <CoachCohortDetailHeader
        group={group}
        canManage={canManage}
        onEdit={() =>
          page.setEditGroupTarget({
            groupId: group.id,
            name: group.name,
            programId: group.programId,
          })
        }
        onExport={() => {
          const link = document.createElement("a");
          link.href = `/api/coach/exports?format=xlsx&cohortId=${group.id}`;
          link.download = "";
          document.body.appendChild(link);
          link.click();
          link.remove();
        }}
        onArchive={(archived) => void page.archiveGroup(group.id, archived)}
        onDelete={() => page.setRemoveGroup({ groupId: group.id, groupName: group.name })}
      />

      <CoachCohortStats members={members} coachCount={group.coaches.length} />

      <CoachCohortMembersCard
        members={members}
        canManage={canManage}
        stageLabels={stageLabels}
        onAddMember={() => page.setMemberPickerGroupId(group.id)}
        onRemoveMember={(member) =>
          page.setRemoveMembership({
            groupId: group.id,
            userId: member.id,
            userEmail: member.email,
            groupName: group.name,
          })
        }
      />

      <CoachCohortCoachesCard
        group={group}
        canManage={canManage}
        onAddCoach={() => page.setCoachPickerGroupId(group.id)}
        onSetManager={(coachId) => void page.setGroupManager(group.id, coachId)}
        onRemoveCoach={(coach) =>
          page.setRemoveCoach({
            groupId: group.id,
            userId: coach.id,
            userEmail: coach.email,
            groupName: group.name,
          })
        }
      />

      <CoachDialogs page={page} />
    </div>
  );
}
