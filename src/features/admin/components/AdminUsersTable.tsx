"use client";

import {
  MoreHorizontal,
  Trash2,
  UserPen,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { UserRole } from "@/types/auth";
import type { CoachUserSummary } from "@/types/coach";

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

interface AdminUsersTableProps {
  users: CoachUserSummary[];
  visibleUsers: CoachUserSummary[];
  isLoading: boolean;
  currentUserId?: number;
  onOpenUser: (user: CoachUserSummary) => void;
  onEdit: (user: CoachUserSummary) => void;
  onDelete: (user: CoachUserSummary) => void;
}

export function AdminUsersTable({
  users,
  visibleUsers,
  isLoading,
  currentUserId,
  onOpenUser,
  onEdit,
  onDelete,
}: AdminUsersTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Utilisateur</TableHead>
            <TableHead>Rôle</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead className="hidden lg:table-cell">Cohortes</TableHead>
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
          ) : visibleUsers.length === 0 ? (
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
            visibleUsers.map((entry) => (
              <TableRow
                key={entry.id}
                className="cursor-pointer"
                onClick={() => onOpenUser(entry)}
              >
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
                <TableCell className="hidden md:table-cell">{entry.applicationCount}</TableCell>
                <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                  {formatCoachDate(entry.lastSeenAt, true)}
                </TableCell>
                <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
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
                      <DropdownMenuItem onSelect={() => onOpenUser(entry)}>
                        Ouvrir la fiche
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onEdit(entry)}>
                        <UserPen className="size-4" />
                        Modifier
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {entry.id !== currentUserId ? (
                        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(entry)}>
                          <Trash2 className="size-4" />
                          Supprimer
                        </DropdownMenuItem>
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
  );
}
