"use client";

import {
  Archive,
  ArchiveRestore,
  GraduationCap,
  MoreHorizontal,
  Trash2,
  UserPlus,
  Users,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CoachGroupSummary } from "@/types/coach";
import { groupMemberLabel } from "@/features/admin/components/adminCohortUtils";

interface AdminCohortsTableProps {
  groups: CoachGroupSummary[];
  onOpenDetail: (group: CoachGroupSummary) => void;
  onOpenMember: (group: CoachGroupSummary) => void;
  onOpenCoach: (group: CoachGroupSummary) => void;
  onOpenArchive: (group: CoachGroupSummary) => void;
  onOpenDelete: (group: CoachGroupSummary) => void;
}

export function AdminCohortsTable({
  groups,
  onOpenDetail,
  onOpenMember,
  onOpenCoach,
  onOpenArchive,
  onOpenDelete,
}: AdminCohortsTableProps) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cohorte</TableHead>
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
                    Créée le {new Date(group.createdAt).toLocaleDateString("fr-BE")}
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
                  {manager ? groupMemberLabel(manager) : "—"}
                </TableCell>
                <TableCell>
                  {group.archivedAt ? (
                    <Badge variant="outline">Archivée</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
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
                      <DropdownMenuItem onSelect={() => onOpenDetail(group)}>
                        Gérer la cohorte
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onOpenMember(group)}>
                        <UserPlus className="size-4" />
                        Ajouter un membre
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onOpenCoach(group)}>
                        <GraduationCap className="size-4" />
                        Assigner un coach
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => onOpenArchive(group)}>
                        {group.archivedAt ? (
                          <ArchiveRestore className="size-4" />
                        ) : (
                          <Archive className="size-4" />
                        )}
                        {group.archivedAt ? "Réactiver" : "Archiver"}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => onOpenDelete(group)}>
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
  );
}
