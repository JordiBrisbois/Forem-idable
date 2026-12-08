"use client";

import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Download,
  GraduationCap,
  MoreHorizontal,
  Plus,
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
import type { CoachGroupSummary } from "@/types/coach";

interface CoachCohortsTableProps {
  groups: CoachGroupSummary[];
  onCreate: () => void;
  onExport: (groupId: number) => void;
  onAddMember: (groupId: number) => void;
  onAddCoach: (groupId: number) => void;
  onCopyCalendar: (groupId: number, name: string) => void;
  onArchive: (groupId: number, archived: boolean) => void;
  onDelete: (groupId: number, name: string) => void;
}

export function CoachCohortsTable({
  groups,
  onCreate,
  onExport,
  onAddMember,
  onAddCoach,
  onCopyCalendar,
  onArchive,
  onDelete,
}: CoachCohortsTableProps) {
  const active = groups.filter((group) => !group.archivedAt);
  const archived = groups.filter((group) => group.archivedAt);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">Cohortes</h2>
          <p className="text-sm text-muted-foreground">
            {active.length} active{active.length > 1 ? "s" : ""} · {archived.length} archivée
            {archived.length > 1 ? "s" : ""}
          </p>
        </div>
        <Button type="button" onClick={onCreate} className="gap-2">
          <Plus className="size-4" />
          Créer une cohorte
        </Button>
      </div>

      {groups.length === 0 ? (
        <Empty className="rounded-xl border border-dashed p-8">
          <EmptyHeader>
            <EmptyTitle>Aucune cohorte</EmptyTitle>
            <EmptyDescription>
              Créez une cohorte pour regrouper des participants et des coachs.
            </EmptyDescription>
          </EmptyHeader>
          <Button type="button" onClick={onCreate} className="mt-3 gap-2">
            <Plus className="size-4" />
            Créer la première cohorte
          </Button>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cohorte</TableHead>\n                <TableHead className="hidden md:table-cell">Programme</TableHead>
                <TableHead>Participants</TableHead>
                <TableHead className="hidden md:table-cell">Coachs</TableHead>
                <TableHead className="hidden lg:table-cell">Manager</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="w-12 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...active, ...archived].map((group) => {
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
                      {group.coaches.length}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {manager ? `${manager.firstName} ${manager.lastName}`.trim() : "—"}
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
                          <DropdownMenuItem onSelect={() => onExport(group.id)}>
                            <Download className="size-4" />
                            Exporter
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onAddMember(group.id)}>
                            <UserPlus className="size-4" />
                            Ajouter un participant
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onAddCoach(group.id)}>
                            <GraduationCap className="size-4" />
                            Attribuer un coach
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onCopyCalendar(group.id, group.name)}>
                            <CalendarDays className="size-4" />
                            Copier l’agenda
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => onArchive(group.id, !group.archivedAt)}
                          >
                            {group.archivedAt ? (
                              <ArchiveRestore className="size-4" />
                            ) : (
                              <Archive className="size-4" />
                            )}
                            {group.archivedAt ? "Réactiver" : "Archiver"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => onDelete(group.id, group.name)}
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
    </div>
  );
}
