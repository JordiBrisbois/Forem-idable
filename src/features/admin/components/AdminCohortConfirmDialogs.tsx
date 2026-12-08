"use client";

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

interface AdminCohortConfirmDialogsProps {
  archiveTarget: CoachGroupSummary | null;
  deleteTarget: CoachGroupSummary | null;
  onArchiveTargetChange: (group: CoachGroupSummary | null) => void;
  onDeleteTargetChange: (group: CoachGroupSummary | null) => void;
  onArchive: (groupId: number, archived: boolean) => Promise<boolean>;
  onDelete: (groupId: number) => Promise<boolean>;
}

export function AdminCohortConfirmDialogs({
  archiveTarget,
  deleteTarget,
  onArchiveTargetChange,
  onDeleteTargetChange,
  onArchive,
  onDelete,
}: AdminCohortConfirmDialogsProps) {
  return (
    <>
      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && onArchiveTargetChange(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {archiveTarget?.archivedAt ? "Réactiver la cohorte ?" : "Archiver la cohorte ?"}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.archivedAt
                ? "La cohorte redeviendra visible et opérationnelle."
                : "La cohorte sera masquée sans être supprimée. Vous pourrez la réactiver plus tard."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onArchiveTargetChange(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              onClick={async () => {
                if (!archiveTarget) return;
                const archived = !archiveTarget.archivedAt;
                const ok = await onArchive(archiveTarget.id, archived);
                if (ok) onArchiveTargetChange(null);
              }}
            >
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && onDeleteTargetChange(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer la cohorte ?</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `« ${deleteTarget.name} » sera supprimée définitivement, avec ses rattachements (membres, coachs, messagerie de cohorte).`
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onDeleteTargetChange(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (!deleteTarget) return;
                const ok = await onDelete(deleteTarget.id);
                if (ok) onDeleteTargetChange(null);
              }}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
