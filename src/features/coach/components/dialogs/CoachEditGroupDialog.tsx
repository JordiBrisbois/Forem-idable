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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCoachingPrograms } from "@/features/coach/hooks/useCoachingPrograms";
import type { CoachEditGroupTarget } from "@/features/coach/types";

const NO_PROGRAM = "none";

interface CoachEditGroupDialogProps {
  target: CoachEditGroupTarget | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (changes: {
    name: string;
    programId: number | null;
    programName: string | null;
  }) => void;
}

function EditGroupForm({
  target,
  onOpenChange,
  onSubmit,
}: {
  target: CoachEditGroupTarget;
  onOpenChange: (open: boolean) => void;
  onSubmit: CoachEditGroupDialogProps["onSubmit"];
}) {
  const { programs } = useCoachingPrograms(true);
  const [name, setName] = useState(target.name);
  const [programId, setProgramId] = useState(
    target.programId ? String(target.programId) : NO_PROGRAM,
  );

  const selectedProgram = programs.find((program) => String(program.id) === programId) ?? null;
  const trimmedName = name.trim();

  return (
    <>
      <DialogHeader>
        <DialogTitle>Modifier la cohorte</DialogTitle>
        <DialogDescription>
          Renommez la cohorte ou rattachez-la à un autre programme.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="coach-group-edit-name">Nom de la cohorte</FieldLabel>
          <Input
            id="coach-group-edit-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Promo 2026"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="coach-group-edit-program">Programme</FieldLabel>
          <Select value={programId} onValueChange={setProgramId}>
            <SelectTrigger id="coach-group-edit-program" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_PROGRAM}>Sans programme</SelectItem>
              {programs.map((program) => (
                <SelectItem key={program.id} value={String(program.id)}>
                  {program.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Annuler
        </Button>
        <Button
          type="button"
          disabled={!trimmedName}
          onClick={() =>
            onSubmit({
              name: trimmedName,
              programId: selectedProgram?.id ?? null,
              programName: selectedProgram?.name ?? null,
            })
          }
        >
          Enregistrer
        </Button>
      </DialogFooter>
    </>
  );
}

export function CoachEditGroupDialog({
  target,
  onOpenChange,
  onSubmit,
}: CoachEditGroupDialogProps) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {target ? (
          <EditGroupForm target={target} onOpenChange={onOpenChange} onSubmit={onSubmit} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
