"use client";

import { canCoach } from "@/lib/authz";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  GraduationCap,
  MoreHorizontal,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { UserPickerDialog } from "@/components/coach/UserPickerDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useAdminClasses } from "@/features/admin/useAdminClasses";
import { labels } from "@/features/labels";
import { CoachGroupMember, CoachGroupSummary, CoachUserSummary } from "@/types/coach";

function memberLabel(entry: CoachGroupMember): string {
  return `${entry.firstName} ${entry.lastName}`.trim() || entry.email;
}

interface AdminClassesSectionProps {
  groups: CoachGroupSummary[];
  users: CoachUserSummary[];
  isLoading: boolean;
  onRefresh: () => Promise<void> | void;
}

export function AdminClassesSection({
  groups,
  users,
  isLoading,
  onRefresh,
}: AdminClassesSectionProps) {
  const classes = useAdminClasses({ refresh: onRefresh });

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [memberGroup, setMemberGroup] = useState<CoachGroupSummary | null>(null);
  const [coachGroup, setCoachGroup] = useState<CoachGroupSummary | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CoachGroupSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoachGroupSummary | null>(null);
  const [detailGroup, setDetailGroup] = useState<CoachGroupSummary | null>(null);

  const [newMember, setNewMember] = useState({ firstName: "", lastName: "", email: "" });

  const beneficiaries = useMemo(
    () => users.filter((entry) => entry.role === "user"),
    [users]
  );

  const memberCandidates = useMemo(() => {
    if (!memberGroup) return [];
    const existing = new Set(memberGroup.members.map((member) => member.id));
    return beneficiaries.filter((entry) => !existing.has(entry.id));
  }, [beneficiaries, memberGroup]);

  const assignableCoaches = useMemo(
    () => users.filter((entry) => canCoach(entry.role)),
    [users]
  );

  const coachCandidates = useMemo(() => {
    if (!coachGroup) return [];
    const existing = new Set(coachGroup.coaches.map((coach) => coach.id));
    return assignableCoaches.filter((entry) => !existing.has(entry.id));
  }, [assignableCoaches, coachGroup]);

  const closeMemberDialog = (open: boolean) => {
    if (!open) {
      setMemberGroup(null);
      setNewMember({ firstName: "", lastName: "", email: "" });
    }
  };

  const canCreateMember =
    newMember.firstName.trim().length > 0 &&
    newMember.lastName.trim().length > 0 &&
    newMember.email.trim().length > 0;

  return (
    <Card id="classes" className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">{labels.classPlural}</CardTitle>
            <CardDescription>
              Créez des {labels.classPlural.toLowerCase()} et ajoutez-y des{" "}
              {labels.beneficiaryPlural.toLowerCase()} et des {labels.coachPlural.toLowerCase()}.
            </CardDescription>
          </div>
          <Button type="button" onClick={() => setIsCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Créer une classe
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <p className="p-5 text-sm text-muted-foreground">Chargement…</p>
        ) : groups.length === 0 ? (
          <div className="p-5">
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              Aucun groupe pour l’instant. Créez le premier pour commencer.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Groupe</TableHead>
                  <TableHead>Membres</TableHead>
                  <TableHead className="hidden md:table-cell">Coachs</TableHead>
                  <TableHead className="hidden lg:table-cell">Manager</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const manager = group.coaches.find((coach) => coach.id === group.managerCoachId);
                  return (
                    <TableRow key={group.id}>
                      <TableCell>
                        <p className="font-medium">{group.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Créé le {new Date(group.createdAt).toLocaleDateString("fr-BE")}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          <Users className="size-3" />
                          {group.members.length}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="secondary">
                          <GraduationCap className="size-3" />
                          {group.coaches.length}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">
                        {manager ? memberLabel(manager) : "—"}
                      </TableCell>
                      <TableCell>
                        {group.archivedAt ? (
                          <Badge variant="outline">Archivé</Badge>
                        ) : (
                          <Badge variant="success">Actif</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions pour ${group.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setDetailGroup(group)}>
                              Gérer le groupe
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setMemberGroup(group)}>
                              <UserPlus className="size-4" />
                              Ajouter un membre
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setCoachGroup(group)}>
                              <GraduationCap className="size-4" />
                              Assigner un coach
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => setArchiveTarget(group)}>
                              {group.archivedAt ? (
                                <ArchiveRestore className="size-4" />
                              ) : (
                                <Archive className="size-4" />
                              )}
                              {group.archivedAt ? "Réactiver" : "Archiver"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setDeleteTarget(group)}
                            >
                              <Trash2 className="size-4" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog
        open={Boolean(detailGroup)}
        onOpenChange={(open) => !open && setDetailGroup(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailGroup?.name}</DialogTitle>
            <DialogDescription>
              Membres, coachs et actions du groupe.
            </DialogDescription>
          </DialogHeader>
          {detailGroup ? (
            <div className="flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-1">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-medium">
                    Membres ({detailGroup.members.length})
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMemberGroup(detailGroup);
                      setDetailGroup(null);
                    }}
                  >
                    <UserPlus className="size-3.5" />
                    Ajouter
                  </Button>
                </div>
                {detailGroup.members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun membre.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {detailGroup.members.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-sm">{memberLabel(member)}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => void classes.removeMember(detailGroup.id, member.id)}
                        >
                          Retirer
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-medium">Coachs ({detailGroup.coaches.length})</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCoachGroup(detailGroup);
                      setDetailGroup(null);
                    }}
                  >
                    <GraduationCap className="size-3.5" />
                    Assigner
                  </Button>
                </div>
                {detailGroup.coaches.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun coach.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {detailGroup.coaches.map((coach) => (
                      <li
                        key={coach.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm">{memberLabel(coach)}</span>
                          {detailGroup.managerCoachId === coach.id ? (
                            <Badge variant="outline">Manager</Badge>
                          ) : null}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => void classes.removeCoach(detailGroup.id, coach.id)}
                        >
                          Retirer
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailGroup(null)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create class */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) setNewClassName("");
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
            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
              Annuler
            </Button>
            <Button
              type="button"
              disabled={newClassName.trim().length === 0 || classes.isCreatingClass}
              onClick={async () => {
                const ok = await classes.createClass(newClassName.trim());
                if (ok) setIsCreateOpen(false);
              }}
            >
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add member: pick existing or create new */}
      <Dialog open={Boolean(memberGroup)} onOpenChange={closeMemberDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajouter un {labels.beneficiarySingular.toLowerCase()}</DialogTitle>
            <DialogDescription>
              {memberGroup ? `Classe : ${memberGroup.name}` : null}
            </DialogDescription>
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
                          if (!memberGroup) return;
                          await classes.addMember(memberGroup.id, candidate.id);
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
                disabled={!canCreateMember || classes.isCreatingBeneficiary}
                onClick={async () => {
                  if (!memberGroup) return;
                  const ok = await classes.createAndAddBeneficiary(memberGroup.id, {
                    email: newMember.email.trim(),
                    firstName: newMember.firstName.trim(),
                    lastName: newMember.lastName.trim(),
                  });
                  if (ok) {
                    setNewMember({ firstName: "", lastName: "", email: "" });
                  }
                }}
              >
                Créer et ajouter
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => closeMemberDialog(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign coach */}
      <UserPickerDialog
        open={Boolean(coachGroup)}
        onOpenChange={(open) => !open && setCoachGroup(null)}
        title="Assigner un coach"
        description={coachGroup ? `Classe : ${coachGroup.name}` : ""}
        users={coachCandidates}
        onSelect={(entry) => {
          if (!coachGroup) return;
          void classes.assignCoach(coachGroup.id, entry.id);
        }}
      />

      {/* Archive confirm */}
      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {archiveTarget?.archivedAt ? "Réactiver la classe ?" : "Archiver la classe ?"}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.archivedAt
                ? "La classe redeviendra visible et opérationnelle."
                : "La classe sera masquée sans être supprimée. Vous pourrez la réactiver plus tard."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setArchiveTarget(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              onClick={async () => {
                if (!archiveTarget) return;
                const archived = !archiveTarget.archivedAt;
                const ok = await classes.archiveClass(archiveTarget.id, archived);
                if (ok) setArchiveTarget(null);
              }}
            >
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Delete confirm */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer la classe ?</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `« ${deleteTarget.name} » sera supprimée définitivement, avec ses rattachements (membres, coachs, messagerie de classe).`
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (!deleteTarget) return;
                const ok = await classes.deleteClass(deleteTarget.id);
                if (ok) setDeleteTarget(null);
              }}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
