"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface AdminClassCreateDialogProps {
  open: boolean;
  isCreating: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string) => Promise<boolean>;
}

export function AdminClassCreateDialog({
  open,
  isCreating,
  onOpenChange,
  onCreate,
}: AdminClassCreateDialogProps) {
  const [newClassName, setNewClassName] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setNewClassName("");
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Créer une classe</DialogTitle>
          <DialogDescription>
            Donnez un nom à la classe (par ex. « Promotion 2026 »).
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="admin-new-class-name">Nom de la classe</FieldLabel>
          <Input
            id="admin-new-class-name"
            value={newClassName}
            onChange={(event) => setNewClassName(event.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            disabled={newClassName.trim().length === 0 || isCreating}
            onClick={async () => {
              const ok = await onCreate(newClassName.trim());
              if (ok) onOpenChange(false);
            }}
          >
            Créer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
