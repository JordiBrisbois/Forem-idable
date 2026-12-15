"use client";

import { Suspense, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  FolderKanban,
  FolderPlus,
  LayoutDashboard,
  MessageSquare,
  Users,
} from "lucide-react";
import { canCoach, isAdmin } from "@/lib/authz";
import { TwoFactorRequiredCard } from "@/components/auth/TwoFactorRequiredCard";
import { isClientMfaRequired } from "@/lib/auth/clientMfa";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/section-header";
import { CoachDialogs } from "@/features/coach/components/CoachDialogs";
import { CoachImportApplicationsDialog } from "@/features/coach/components/CoachImportApplicationsDialog";
import { CoachUserStageDialog } from "@/features/coach/components/CoachUserStageDialog";
import { CoachUserSheet } from "@/features/coach/components/CoachUserSheet";
import {
  CoachSectionNav,
  type CoachSectionId,
  COACH_SECTIONS,
} from "@/features/coach/components/CoachSectionNav";
import { CoachOverviewSection } from "@/features/coach/components/CoachOverviewSection";
import { CoachParticipantsTable } from "@/features/coach/components/CoachParticipantsTable";
import { CoachCohortsTable } from "@/features/coach/components/CoachCohortsTable";
import { CoachExportsSection } from "@/features/coach/components/CoachExportsSection";
import { CoachCalendarSection } from "@/features/coach/components/CoachCalendarSection";
import { useCoachPageState } from "@/features/coach/useCoachPageState";
import { useCoachingVocabulary } from "@/features/coach/hooks/useCoachingVocabulary";
import { useToastFeedback } from "@/hooks/useToastFeedback";

function isCoachSection(value: string | null): value is CoachSectionId {
  return COACH_SECTIONS.some((section) => section.id === value);
}

function CoachPageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-10 w-full" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}

function CoachPageContent() {
  const page = useCoachPageState();
  const { vocabulary, stages } = useCoachingVocabulary();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSection = searchParams.get("section");
  // Derived from the URL rather than copied into state, so a sidebar link (which
  // changes the query without remounting the page) switches tabs immediately.
  const section: CoachSectionId = isCoachSection(requestedSection) ? requestedSection : "overview";

  useToastFeedback(page.feedback, { title: "Espace coaching" });
  useToastFeedback(page.apiKeysFeedback, { title: "Clés API coach" });

  const changeSection = useCallback(
    (next: CoachSectionId) => {
      const params = new URLSearchParams(window.location.search);
      if (next === "overview") {
        params.delete("section");
      } else {
        params.set("section", next);
      }
      const query = params.toString();
      router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname, {
        scroll: false,
      });
    },
    [router],
  );

  const downloadCohort = (groupId: number) => {
    const link = document.createElement("a");
    link.href = `/api/coach/exports?format=xlsx&cohortId=${groupId}`;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (page.isAuthLoading || page.isLoading) return <CoachPageSkeleton />;

  if (isClientMfaRequired(page.user)) {
    return <TwoFactorRequiredCard />;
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

  const users = page.dashboard?.users ?? [];
  const groups = page.dashboard?.groups ?? [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 animate-in fade-in duration-500">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Users className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-black tracking-tight">Espace coaching</h1>
            <p className="text-sm text-muted-foreground">
              Participants, cohortes et suivi quotidien.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="capitalize">
            {page.user.role}
          </Badge>
          <Button
            type="button"
            variant="outline"
            onClick={() => changeSection("exports")}
            className="gap-2"
          >
            <Download className="size-4" />
            Exporter
          </Button>
          <Button type="button" onClick={() => page.setIsCreateGroupOpen(true)} className="gap-2">
            <FolderPlus className="size-4" />
            Créer une cohorte
          </Button>
        </div>
      </header>

      {page.undoAction ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm">
          <span>{page.undoAction.label}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void page.undoLastAction()}
          >
            Annuler
          </Button>
        </div>
      ) : null}

      <CoachSectionNav
        section={section}
        onChange={changeSection}
        labels={{ participants: vocabulary.participantPlural, cohorts: vocabulary.cohortPlural }}
      />

      <div id={section} className="flex flex-col gap-4">
        {section === "overview" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={LayoutDashboard}
              title="Vue d'ensemble"
              description="Priorités du jour, cohortes et participants en un coup d'œil."
            />
            <CoachOverviewSection
              users={users}
              groups={groups}
              prioritySections={page.prioritySections}
              onOpenUser={(userId, jobId) => page.openUserFromActivity(userId, jobId ?? null)}
              onNavigate={changeSection}
            />
          </div>
        ) : null}

        {section === "participants" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={Users}
              title={vocabulary.participantPlural}
              description="Tous les participants de votre périmètre. Ouvrez une fiche pour le suivi."
            />
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-4">
                <CoachParticipantsTable
                  users={users}
                  onOpenUser={(userId) => page.setSelectedUserId(userId)}
                  stageLabels={Object.fromEntries(stages.map((stage) => [stage.key, stage.label]))}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {section === "cohorts" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={FolderKanban}
              title={vocabulary.cohortPlural}
              description="Regroupez les participants et les coachs par cohorte."
              actions={
                <Button
                  type="button"
                  onClick={() => page.setIsCreateGroupOpen(true)}
                  className="gap-2"
                >
                  <FolderPlus className="size-4" />
                  Créer une cohorte
                </Button>
              }
            />
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-4">
                <CoachCohortsTable
                  groups={groups}
                  currentUserId={page.user.id}
                  isAdmin={isAdmin(page.user.role)}
                  onCreate={() => page.setIsCreateGroupOpen(true)}
                  onExport={downloadCohort}
                  onEdit={(group) =>
                    page.setEditGroupTarget({
                      groupId: group.id,
                      name: group.name,
                      programId: group.programId,
                    })
                  }
                  onAddMember={page.setMemberPickerGroupId}
                  onAddCoach={page.setCoachPickerGroupId}
                  onSetManager={page.setManagerPickerGroupId}
                  onCopyCalendar={(groupId, name) => void page.copyGroupCalendarUrl(groupId, name)}
                  onArchive={(groupId, archived) => void page.archiveGroup(groupId, archived)}
                  onDelete={(groupId, name) => page.setRemoveGroup({ groupId, groupName: name })}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {section === "messages" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={MessageSquare}
              title="Messages"
              description="Les messages restent centralisés dans la messagerie, avec le contexte des cohortes."
            />
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-4">
                <Button asChild>
                  <Link href="/messages">Ouvrir la messagerie</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {section === "calendar" ? (
          <CoachCalendarSection
            users={users}
            onOpenUser={(userId) => page.setSelectedUserId(userId)}
            onCopyCalendar={() => void page.copyAllGroupsCalendarUrl()}
          />
        ) : null}

        {section === "exports" ? <CoachExportsSection groups={groups} /> : null}
      </div>

      <CoachUserSheet
        key={`${page.selectedUser?.id ?? "none"}:${page.activityTargetJobId ?? "base"}`}
        currentUserId={page.user.id}
        isAdmin={isAdmin(page.user.role)}
        canEditUser={page.canEditSelectedUser}
        canManageApiKeys={Boolean(page.canManageSelectedUserApiKeys)}
        open={Boolean(page.selectedUser)}
        user={page.selectedUser}
        initialJobId={page.activityTargetJobId}
        savingCoachNoteKey={page.savingCoachNoteKey}
        onOpenChange={page.closeSelectedUserSheet}
        onExport={page.exportUserApplications}
        onOpenApiKeys={() => void page.openManagedUserApiKeys()}
        onOpenImport={() => page.setImportTargetUserId(page.selectedUser?.id ?? null)}
        onEdit={page.openSelectedUserEditor}
        onDeleteUser={page.openSelectedUserDeletion}
        onOpenStageChange={page.openSelectedUserStageChange}
        onSavePrivateCoachNote={(userId, jobId, content) =>
          page.savePrivateCoachNote(userId, jobId, content)
        }
        onCreateSharedCoachNote={(userId, jobId, content) =>
          page.createSharedCoachNote(userId, jobId, content)
        }
        onUpdateSharedCoachNote={(userId, jobId, noteId, content) =>
          page.updateSharedCoachNote(userId, jobId, noteId, content)
        }
        onDeleteSharedCoachNote={(userId, jobId, noteId) =>
          page.deleteSharedCoachNote(userId, jobId, noteId)
        }
        onUpdateApplication={(userId, jobId, patch) =>
          page.updateManagedApplication(userId, jobId, patch)
        }
        onDeleteApplication={(userId, jobId) => page.deleteManagedApplication(userId, jobId)}
      />

      <CoachUserStageDialog
        open={Boolean(page.stageDialogUser)}
        userName={
          page.stageDialogUser
            ? `${page.stageDialogUser.firstName} ${page.stageDialogUser.lastName}`.trim() ||
              page.stageDialogUser.email
            : ""
        }
        currentStage={page.stageDialogUser?.beneficiaryStage ?? "internship_search"}
        onOpenChange={page.closeStageDialog}
        onConfirm={(stage, reason) => {
          if (page.stageDialogUser) {
            page.updateBeneficiaryStage(page.stageDialogUser.id, stage, reason);
          }
          page.setStageDialogUser(null);
        }}
      />

      <CoachDialogs page={page} />

      <CoachImportApplicationsDialog
        open={Boolean(page.importTargetUser)}
        userLabel={page.importTargetUser ? page.importTargetUser.email : "ce participant"}
        isImporting={page.isImportingApplications}
        onOpenChange={page.closeImportDialog}
        onImport={(rows, dateFormat) => {
          if (!page.importTargetUser) return Promise.resolve(null);
          return page.importApplicationsForUser(page.importTargetUser.id, dateFormat, rows);
        }}
      />
    </div>
  );
}

export default function CoachPage() {
  return (
    <Suspense fallback={<CoachPageSkeleton />}>
      <CoachPageContent />
    </Suspense>
  );
}
