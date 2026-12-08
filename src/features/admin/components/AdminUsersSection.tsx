"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocalPagination } from "@/components/ui/local-pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminUsersTable } from "@/features/admin/components/AdminUsersTable";
import { AdminUserDeleteDialog } from "@/features/admin/components/AdminUserDeleteDialog";
import {
  AdminUserCreateDialog,
  AdminUserEditDialog,
} from "@/features/admin/components/AdminUserDialogs";
import { useAdminUsersDirectory } from "@/features/admin/components/useAdminUsersDirectory";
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
  const directory = useAdminUsersDirectory(users);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CoachUserSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoachUserSummary | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submitCreate = async (payload: {
    email: string;
    firstName: string;
    lastName: string;
    password?: string;
    searchGoal?: SearchGoal;
  }) => {
    setIsSaving(true);
    try {
      return await onCreateUser(payload);
    } finally {
      setIsSaving(false);
    }
  };

  const submitEdit = async (
    userId: number,
    payload: { firstName: string; lastName: string; password?: string }
  ) => {
    setIsSaving(true);
    try {
      return await onUpdateUser(userId, payload);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Utilisateurs</h2>
          <p className="text-sm text-muted-foreground">
            {users.length} comptes · rôles, cohortes et activité.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="size-4" />
          Créer un bénéficiaire
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={directory.search}
            onChange={(event) => directory.setSearch(event.target.value)}
            placeholder="Nom, email ou cohorte..."
            className="pl-9"
            aria-label="Rechercher un utilisateur"
          />
        </div>
        <Select
          value={directory.role}
          onValueChange={(value) => directory.setRole(value as "all" | UserRole)}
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

      <AdminUsersTable
        users={users}
        visibleUsers={directory.visible}
        isLoading={isLoading}
        currentUserId={currentUserId}
        onEdit={setEditTarget}
        onSetPlan={onSetPlan}
        onPromoteCoach={onPromoteCoach}
        onDemoteCoach={onDemoteCoach}
        onDelete={setDeleteTarget}
      />

      <LocalPagination
        currentPage={directory.page}
        pageCount={directory.pageCount}
        totalCount={directory.filtered.length}
        pageSize={directory.pageSize}
        itemLabel="utilisateurs"
        onPageChange={directory.setPage}
      />

      <AdminUserCreateDialog
        open={createOpen}
        isSaving={isSaving}
        onOpenChange={setCreateOpen}
        onCreate={submitCreate}
      />

      <AdminUserEditDialog
        user={editTarget}
        isSaving={isSaving}
        onOpenChange={(open) => !open && setEditTarget(null)}
        onUpdate={submitEdit}
      />

      <AdminUserDeleteDialog
        user={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onDelete={onDeleteUser}
      />
    </div>
  );
}
