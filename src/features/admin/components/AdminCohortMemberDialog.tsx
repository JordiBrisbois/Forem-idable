"use client";

import { useMemo, useState } from "react";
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
import { labels } from "@/features/labels";
import { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

const EMPTY_MEMBER = { firstName: "", lastName: "", email: "" };

interface AdminCohortMemberDialogProps {
  group: CoachGroupSummary | null;
  beneficiaries: CoachUserSummary[];
  isCreatingBeneficiary: boolean;
  onOpenChange: (open: boolean) => void;
  onAddExisting: (groupId: number, userId: number) => Promise<unknown> | void;
  onCreateAndAdd: (
    groupId: number,
    input: { email: string; firstName: string; lastName: string }
  ) => Promise<boolean>;
}

export function AdminCohortMemberDialog({
  group,
  beneficiaries,
  isCreatingBeneficiary,
  onOpenChange,
  onAddExisting,
  onCreateAndAdd,
}: AdminCohortMemberDialogProps) {
  const [newMember, setNewMember] = useState(EMPTY_MEMBER);

  const memberCandidates = useMemo(() => {
    if (!group) return [];
    const existing = new Set(group.members.map((member) => member.id));
    return beneficiaries.filter((entry) => !existing.has(entry.id));
  }, [beneficiaries, group]);

  const canCreateMember =
    newMember.firstName.trim().length > 0 &&
    newMember.lastName.trim().length > 0 &&
    newMember.email.trim().length > 0;

  const close = (open: boolean) => {
    if (!open) {
      setNewMember(EMPTY_MEMBER);
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={Boolean(group)} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ajouter un {labels.beneficiarySingular.toLowerCase()}</DialogTitle>
          <DialogDescription>{group ? `Cohorte : ${group.name}` : null}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Bénéficiaires existants</p>
            {memberCandidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun bénéficiaire disponible. Créez-en un ci-dessous.
              </p>
            ) : (
              <div className="flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
                {memberCandidates.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {`${candidate.firstName} ${candidate.lastName}`.trim() || candidate.email}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{candidate.email}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        if (!group) return;
                        await onAddExisting(group.id, candidate.id);
                      }}
                    >
                      Ajouter
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4">
            <p className="text-sm font-medium">Créer un nouveau bénéficiaire</p>
            <FieldGroup className="grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="admin-new-member-first-name">Prénom</FieldLabel>
                  <Input
                    id="admin-new-member-first-name"
                    value={newMember.firstName}
                    onChange={(event) =>
                      setNewMember((current) => ({ ...current, firstName: event.target.value }))
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="admin-new-member-last-name">Nom</FieldLabel>
                  <Input
                    id="admin-new-member-last-name"
                    value={newMember.lastName}
                    onChange={(event) =>
                      setNewMember((current) => ({ ...current, lastName: event.target.value }))
                    }
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="admin-new-member-email">Email</FieldLabel>
                <Input
                  id="admin-new-member-email"
                  type="email"
                  value={newMember.email}
                  onChange={(event) =>
                    setNewMember((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </Field>
            </FieldGroup>
            <Button
              type="button"
              disabled={!canCreateMember || isCreatingBeneficiary}
              onClick={async () => {
                if (!group) return;
                const ok = await onCreateAndAdd(group.id, {
                  email: newMember.email.trim(),
                  firstName: newMember.firstName.trim(),
                  lastName: newMember.lastName.trim(),
                });
                if (ok) {
                  setNewMember(EMPTY_MEMBER);
                }
              }}
            >
              Créer et ajouter
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => close(false)}>
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
