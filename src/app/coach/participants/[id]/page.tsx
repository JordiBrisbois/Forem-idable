"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { canCoach, isAdmin } from "@/lib/authz";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CoachDialogs } from "@/features/coach/components/CoachDialogs";
import { CoachImportApplicationsDialog } from "@/features/coach/components/CoachImportApplicationsDialog";
import { CoachUserSheetBody } from "@/features/coach/components/CoachUserSheet";
import { CoachUserStageDialog } from "@/features/coach/components/CoachUserStageDialog";
import { useCoachPageState } from "@/features/coach/useCoachPageState";

export default function CoachParticipantPage() {
  const params = useParams<{ id: string }>();
  const page = useCoachPageState();
  const userId = Number(params.id);
  const user = page.dashboard?.users.find((entry) => entry.id === userId) ?? null;

  useEffect(() => {
    if (user) page.setSelectedUserId(user.id);
  }, [user, page]);

  if (page.isAuthLoading || page.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-96 w-full rounded-2xl" />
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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <Button asChild variant="ghost" className="w-fit gap-2">
        <Link href="/coach?section=participants">
          <ArrowLeft className="size-4" />
          Retour aux {`participants`}
        </Link>
      </Button>

      {user ? (
        <Card className="overflow-hidden">
          <CoachUserSheetBody
            currentUserId={page.user.id}
            isAdmin={isAdmin(page.user.role)}
            canEditUser={isAdmin(page.user.role) || user.role === "user"}
            canManageApiKeys={isAdmin(page.user.role) && canCoach(user.role)}
            user={user}
            initialJobId={page.activityTargetJobId}
            savingCoachNoteKey={page.savingCoachNoteKey}
            onExport={page.exportUserApplications}
            onOpenApiKeys={() => void page.openManagedUserApiKeys()}
            onOpenImport={() => page.setImportTargetUserId(user.id)}
            onEdit={page.openSelectedUserEditor}
            onDeleteUser={page.openSelectedUserDeletion}
            onOpenStageChange={page.openSelectedUserStageChange}
            showFullPageLink={false}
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
            onDeleteApplication={(userId, jobId) =>
              page.deleteManagedApplication(userId, jobId)
            }
          />
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-sm text-muted-foreground">
            Participant introuvable ou hors de votre périmètre.
          </CardContent>
        </Card>
      )}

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
