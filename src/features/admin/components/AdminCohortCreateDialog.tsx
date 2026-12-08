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

interface AdminCohortCreateDialogProps {
  open: boolean;
  isCreating: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string) => Promise<boolean>;
}

export function AdminCohortCreateDialog({
  open,
  isCreating,
  onOpenChange,
  onCreate,
}: AdminCohortCreateDialogProps) {
  const [newCohortName, setNewCohortName] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setNewCohortName("");
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Créer une cohorte</DialogTitle>
          <DialogDescription>
            Donnez un nom à la cohorte (par ex. « Promotion 2026 »).
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="admin-new-cohort-name">Nom de la cohorte</FieldLabel>
          <Input
            id="admin-new-cohort-name"
            value={newCohortName}
            onChange={(event) => setNewCohortName(event.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            disabled={newCohortName.trim().length === 0 || isCreating}
            onClick={async () => {
              const ok = await onCreate(newCohortName.trim());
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
