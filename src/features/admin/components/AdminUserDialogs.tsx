"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminCreatedAccountResponse } from "@/features/admin/adminApi";
import type { CoachUserSummary } from "@/types/coach";
import type { SearchGoal } from "@/types/preferences";

interface AdminUserFormState {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  searchGoal: SearchGoal;
}

function emptyForm(): AdminUserFormState {
  return { firstName: "", lastName: "", email: "", password: "", searchGoal: "job" };
}

interface AdminUserCreateDialogProps {
  open: boolean;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: {
    email: string;
    firstName: string;
    lastName: string;
    password?: string;
    searchGoal?: SearchGoal;
  }) => Promise<AdminCreatedAccountResponse | null>;
}

export function AdminUserCreateDialog({
  open,
  isSaving,
  onOpenChange,
  onCreate,
}: AdminUserCreateDialogProps) {
  const [form, setForm] = useState<AdminUserFormState>(emptyForm);
  const [created, setCreated] = useState<AdminCreatedAccountResponse | null>(null);

  const resetAndClose = (next: boolean) => {
    if (!next) {
      setForm(emptyForm());
      setCreated(null);
    }
    onOpenChange(next);
  };

  const canCreate =
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    form.email.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Créer un bénéficiaire</DialogTitle>
          <DialogDescription>
            Le compte est créé avec le rôle bénéficiaire. Un mot de passe temporaire peut être
            généré.
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <div className="space-y-3 text-sm">
            <p>Compte créé : {created.user?.email}</p>
            {created.temporaryPassword ? (
              <div className="rounded-lg bg-muted p-3">
                <p className="text-xs text-muted-foreground">Mot de passe temporaire</p>
                <code className="break-all font-mono">{created.temporaryPassword}</code>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="new-user-first">Prénom</Label>
              <Input
                id="new-user-first"
                value={form.firstName}
                onChange={(event) => setForm({ ...form, firstName: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="new-user-last">Nom</Label>
              <Input
                id="new-user-last"
                value={form.lastName}
                onChange={(event) => setForm({ ...form, lastName: event.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="new-user-email">Email</Label>
              <Input
                id="new-user-email"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="new-user-password">Mot de passe (optionnel)</Label>
              <Input
                id="new-user-password"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="Laisser vide pour générer"
              />
            </div>
          </div>
        )}
        <DialogFooter>
          {created ? (
            <Button onClick={() => resetAndClose(false)}>Fermer</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => resetAndClose(false)}>
                Annuler
              </Button>
              <Button
                disabled={!canCreate || isSaving}
                onClick={async () => {
                  const result = await onCreate({
                    firstName: form.firstName.trim(),
                    lastName: form.lastName.trim(),
                    email: form.email.trim(),
                    password: form.password.trim() || undefined,
                    searchGoal: form.searchGoal,
                  });
                  if (result) setCreated(result);
                }}
              >
                {isSaving ? "Création…" : "Créer"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AdminUserEditDialogProps {
  user: CoachUserSummary | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (
    userId: number,
    payload: { firstName: string; lastName: string; password?: string }
  ) => Promise<boolean>;
}

export function AdminUserEditDialog({
  user,
  isSaving,
  onOpenChange,
  onUpdate,
}: AdminUserEditDialogProps) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent>
        {user ? (
          <AdminUserEditForm
            key={user.id}
            user={user}
            isSaving={isSaving}
            onCancel={() => onOpenChange(false)}
            onUpdate={onUpdate}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AdminUserEditForm({
  user,
  isSaving,
  onCancel,
  onUpdate,
}: {
  user: CoachUserSummary;
  isSaving: boolean;
  onCancel: () => void;
  onUpdate: (
    userId: number,
    payload: { firstName: string; lastName: string; password?: string }
  ) => Promise<boolean>;
}) {
  const [form, setForm] = useState<AdminUserFormState>({
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    password: "",
    searchGoal: user.searchGoal,
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Modifier l&apos;utilisateur</DialogTitle>
        <DialogDescription>
          Les changements sont journalisés dans l&apos;audit.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="edit-user-first">Prénom</Label>
          <Input
            id="edit-user-first"
            value={form.firstName}
            onChange={(event) => setForm({ ...form, firstName: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="edit-user-last">Nom</Label>
          <Input
            id="edit-user-last"
            value={form.lastName}
            onChange={(event) => setForm({ ...form, lastName: event.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="edit-user-password">Nouveau mot de passe (optionnel)</Label>
          <Input
            id="edit-user-password"
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button
          disabled={isSaving}
          onClick={async () => {
            const ok = await onUpdate(user.id, {
              firstName: form.firstName.trim(),
              lastName: form.lastName.trim(),
              password: form.password.trim() || undefined,
            });
            if (ok) onCancel();
          }}
        >
          {isSaving ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </DialogFooter>
    </>
  );
}
