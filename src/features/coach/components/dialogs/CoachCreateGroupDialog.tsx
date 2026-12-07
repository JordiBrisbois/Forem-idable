"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface ProgramOption {
  id: number;
  name: string;
}

interface CoachCreateGroupDialogProps {
  open: boolean;
  groupName: string;
  onOpenChange: (open: boolean) => void;
  onGroupNameChange: (value: string) => void;
  onCreateGroup: (programId?: number) => void;
}

export function CoachCreateGroupDialog({
  open,
  groupName,
  onOpenChange,
  onGroupNameChange,
  onCreateGroup,
}: CoachCreateGroupDialogProps) {
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [programId, setProgramId] = useState("");

  useEffect(() => {
    if (!open) return;
    void fetch("/api/coaching/programs", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { programs?: ProgramOption[] } | null) => {
        setPrograms(data?.programs ?? []);
      })
      .catch(() => undefined);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Créer une cohorte</DialogTitle>
          <DialogDescription>
            Les admins voient toutes les cohortes. Le coach créateur y est affecté automatiquement.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="coach-group-name">Nom de la cohorte</FieldLabel>
            <Input
              id="coach-group-name"
              value={groupName}
              onChange={(event) => onGroupNameChange(event.target.value)}
              placeholder="Ex. Promo 2026"
            />
          </Field>
          {programs.length > 0 ? (
            <Field>
              <FieldLabel htmlFor="coach-group-program">Programme</FieldLabel>
              <select
                id="coach-group-program"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={programId}
                onChange={(event) => setProgramId(event.target.value)}
              >
                <option value="">Sans programme</option>
                {programs.map((program) => (
                  <option key={program.id} value={String(program.id)}>
                    {program.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </FieldGroup>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            onClick={() => onCreateGroup(programId ? Number(programId) : undefined)}
            disabled={!groupName.trim()}
          >
            Créer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
