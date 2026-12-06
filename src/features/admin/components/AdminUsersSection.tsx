"use client";

import { useMemo, useState } from "react";
import {
  MoreHorizontal,
  Plus,
  Search,
  ShieldMinus,
  ShieldPlus,
  Sparkles,
  Trash2,
  UserPen,
} from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalPagination } from "@/components/ui/local-pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { AdminCreatedAccountResponse } from "@/features/admin/adminApi";
import type { UserRole } from "@/types/auth";
import type { CoachUserSummary } from "@/types/coach";
import type { SearchGoal } from "@/types/preferences";

interface AdminUsersSectionProps {
  users: CoachUserSummary[];
  isLoading: boolean;
  currentUserId?: number;
  onRefresh: () => Promise<void> | void;
  onPromoteCoach: (userId: number) => Promise<boolean>;
  onDemoteCoach: (userId: number) => Promise<boolean>;
  onUpdateUser: (
    userId: number,
    payload: { firstName: string; lastName: string; password?: string }
  ) => Promise<boolean>;
  onDeleteUser: (userId: number) => Promise<boolean>;
  onSetPlan: (userId: number, plan: "standard" | "premium") => Promise<boolean>;
  onCreateUser: (payload: {
    email: string;
    firstName: string;
    lastName: string;
    password?: string;
    searchGoal?: SearchGoal;
  }) => Promise<AdminCreatedAccountResponse | null>;
}

const PLAN_LABELS: Record<string, string> = {
  standard: "Standard",
  premium: "Premium",
  coach: "Coach",
  admin: "Admin",
};

const ROLE_LABELS: Record<UserRole, string> = {
  user: "Bénéficiaire",
  coach: "Coach",
  admin: "Admin",
};

const PAGE_SIZE = 10;

export function AdminUsersSection({
  users,
  isLoading,
  currentUserId,
  onPromoteCoach,
  onDemoteCoach,
  onUpdateUser,
  onDeleteUser,
  onSetPlan,
  onCreateUser,
}: AdminUsersSectionProps) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"all" | UserRole>("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState<AdminCreatedAccountResponse | null>(null);
  const [editTarget, setEditTarget] = useState<CoachUserSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoachUserSummary | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    searchGoal: "job" as SearchGoal,
  });
  const [isSaving, setIsSaving] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((entry) => {
      if (role !== "all" && entry.role !== role) return false;
      if (!query) return true;
      return [entry.firstName, entry.lastName, entry.email, ...entry.groupNames]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [users, role, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetForm = () => {
    setForm({ firstName: "", lastName: "", email: "", password: "", searchGoal: "job" });
  };

  const openCreate = () => {
    resetForm();
    setCreated(null);
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    setIsSaving(true);
    const result = await onCreateUser({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      password: form.password.trim() || undefined,
      searchGoal: form.searchGoal,
    });
    setIsSaving(false);
    if (result) setCreated(result);
  };

  const submitEdit = async () => {
    if (!editTarget) return;
    setIsSaving(true);
    const ok = await onUpdateUser(editTarget.id, {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      password: form.password.trim() || undefined,
    });
    setIsSaving(false);
    if (ok) setEditTarget(null);
  };

  const canCreate =
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    form.email.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Utilisateurs</h2>
          <p className="text-sm text-muted-foreground">
            {users.length} comptes · rôles, classes et activité.
          </p>
        </div>
        <Button type="button" onClick={openCreate} className="gap-2">
          <Plus className="size-4" />
          Créer un bénéficiaire
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Nom, email ou classe..."
            className="pl-9"
            aria-label="Rechercher un utilisateur"
          />
        </div>
        <Select
          value={role}
          onValueChange={(value) => {
            setRole(value as "all" | UserRole);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44" aria-label="Filtrer par rôle">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les rôles</SelectItem>
            <SelectItem value="user">Bénéficiaires</SelectItem>
            <SelectItem value="coach">Coachs</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Utilisateur</TableHead>
              <TableHead>Rôle</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead className="hidden lg:table-cell">Classes</TableHead>
              <TableHead className="hidden md:table-cell">Candidatures</TableHead>
              <TableHead className="hidden xl:table-cell">Dernière activité</TableHead>
              <TableHead className="w-12 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                  Chargement des utilisateurs…
                </TableCell>
              </TableRow>
            ) : visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>Aucun utilisateur</EmptyTitle>
                      <EmptyDescription>Aucun compte ne correspond à ce filtre.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              visible.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{getCoachUserDisplayName(entry)}</span>
                      <span className="text-xs text-muted-foreground">{entry.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        entry.role === "admin"
                          ? "default"
                          : entry.role === "coach"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {ROLE_LABELS[entry.role]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {PLAN_LABELS[entry.aiPlan ?? "standard"] ?? entry.aiPlan ?? "Standard"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {entry.groupNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {entry.groupNames.map((name) => (
                          <Badge key={name} variant="outline">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Aucune</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {entry.applicationCount}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                    {formatCoachDate(entry.lastSeenAt, true)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions pour ${getCoachUserDisplayName(entry)}`}
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditTarget(entry);
                            setForm({
                              firstName: entry.firstName,
                              lastName: entry.lastName,
                              email: entry.email,
                              password: "",
                              searchGoal: entry.searchGoal,
                            });
                          }}
                        >
                          <UserPen className="size-4" />
                          Modifier
                        </DropdownMenuItem>
                        {entry.role === "user" && entry.aiPlan !== "premium" ? (
                          <DropdownMenuItem
                            onSelect={() => void onSetPlan(entry.id, "premium")}
                          >
                            <Sparkles className="size-4" />
                            Passer en Premium
                          </DropdownMenuItem>
                        ) : null}
                        {entry.role === "user" && entry.aiPlan === "premium" ? (
                          <DropdownMenuItem
                            onSelect={() => void onSetPlan(entry.id, "standard")}
                          >
                            Repasser en Standard
                          </DropdownMenuItem>
                        ) : null}
                        {entry.role === "user" ? (
                          <DropdownMenuItem
                            onSelect={() => void onPromoteCoach(entry.id)}
                          >
                            <ShieldPlus className="size-4" />
                            Promouvoir coach
                          </DropdownMenuItem>
                        ) : null}
                        {entry.role === "coach" ? (
                          <DropdownMenuItem
                            onSelect={() => void onDemoteCoach(entry.id)}
                          >
                            <ShieldMinus className="size-4" />
                            Rétrograder
                          </DropdownMenuItem>
                        ) : null}
                        {entry.id !== currentUserId ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setDeleteTarget(entry)}
                            >
                              <Trash2 className="size-4" />
                              Supprimer
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <LocalPagination
        currentPage={safePage}
        pageCount={pageCount}
        totalCount={filtered.length}
        pageSize={PAGE_SIZE}
        itemLabel="utilisateurs"
        onPageChange={setPage}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer un bénéficiaire</DialogTitle>
            <DialogDescription>
              Le compte est créé avec le rôle bénéficiaire. Un mot de passe temporaire peut
              être généré.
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
              <Button onClick={() => setCreateOpen(false)}>Fermer</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Annuler
                </Button>
                <Button disabled={!canCreate || isSaving} onClick={() => void submitCreate()}>
                  {isSaving ? "Création…" : "Créer"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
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
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Annuler
            </Button>
            <Button disabled={isSaving} onClick={() => void submitEdit()}>
              {isSaving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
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
                if (!deleteTarget) return;
                void onDeleteUser(deleteTarget.id).then((ok) => {
                  if (ok) setDeleteTarget(null);
                });
              }}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
