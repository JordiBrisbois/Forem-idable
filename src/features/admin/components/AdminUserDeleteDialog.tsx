"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { CoachUserSummary } from "@/types/coach";

interface AdminUserDeleteDialogProps {
  user: CoachUserSummary | null;
  onOpenChange: (open: boolean) => void;
  onDelete: (userId: number) => Promise<boolean>;
}

export function AdminUserDeleteDialog({
  user,
  onOpenChange,
  onDelete,
}: AdminUserDeleteDialogProps) {
  return (
    <AlertDialog open={Boolean(user)} onOpenChange={(open) => !open && onOpenChange(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer cet utilisateur ?</AlertDialogTitle>
          <AlertDialogDescription>
            Cette action supprime le compte et ses données associées. Elle est journalisée.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!user) return;
              void onDelete(user.id).then((ok) => {
                if (ok) onOpenChange(false);
              });
            }}
          >
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
