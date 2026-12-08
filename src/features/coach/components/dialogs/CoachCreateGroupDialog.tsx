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

const NO_PROGRAM = "none";

interface CoachCreateGroupDialogProps {
  open: boolean;
  groupName: string;
  isPending?: boolean;
  onOpenChange: (open: boolean) => void;
  onGroupNameChange: (value: string) => void;
  onCreateGroup: (program?: { id: number; name: string }) => void;
}

function CreateGroupForm({
  groupName,
  isPending,
  onOpenChange,
  onGroupNameChange,
  onCreateGroup,
}: Omit<CoachCreateGroupDialogProps, "open">) {
  const { programs } = useCoachingPrograms(true);
  const [programId, setProgramId] = useState(NO_PROGRAM);

  const selectedProgram = programs.find((program) => String(program.id) === programId);

  return (
    <>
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
            <Select value={programId} onValueChange={setProgramId}>
              <SelectTrigger id="coach-group-program" className="w-full">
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
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Annuler
        </Button>
        <Button
          type="button"
          onClick={() => onCreateGroup(selectedProgram)}
          disabled={!groupName.trim() || isPending}
        >
          {isPending ? "Création..." : "Créer"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function CoachCreateGroupDialog({ open, ...props }: CoachCreateGroupDialogProps) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? <CreateGroupForm {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}
