"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Download,
  GraduationCap,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  UserCog,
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
import { Input } from "@/components/ui/input";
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
import type { CoachGroupSummary } from "@/types/coach";

interface CoachCohortsTableProps {
  groups: CoachGroupSummary[];
  currentUserId: number;
  isAdmin: boolean;
  onCreate: () => void;
  onExport: (groupId: number) => void;
  onEdit: (group: CoachGroupSummary) => void;
  onAddMember: (groupId: number) => void;
  onAddCoach: (groupId: number) => void;
  onSetManager: (groupId: number) => void;
  onCopyCalendar: (groupId: number, name: string) => void;
  onArchive: (groupId: number, archived: boolean) => void;
  onDelete: (groupId: number, name: string) => void;
}

const PAGE_SIZE = 10;

type StatusFilter = "active" | "archived" | "all";

export function CoachCohortsTable({
  groups,
  currentUserId,
  isAdmin,
  onCreate,
  onExport,
  onEdit,
  onAddMember,
  onAddCoach,
  onSetManager,
  onCopyCalendar,
  onArchive,
  onDelete,
}: CoachCohortsTableProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [program, setProgram] = useState("all");
  const [page, setPage] = useState(1);

  const active = groups.filter((group) => !group.archivedAt);
  const archived = groups.filter((group) => group.archivedAt);

  const programOptions = useMemo(
    () =>
      Array.from(
        new Set(
          groups
            .map((group) => group.programName)
            .filter((name): name is string => Boolean(name))
        )
      ).sort((left, right) => left.localeCompare(right, "fr")),
    [groups]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const byStatus =
      status === "active" ? active : status === "archived" ? archived : groups;

    return byStatus.filter((group) => {
      if (program !== "all") {
        if (program === "none" ? Boolean(group.programName) : group.programName !== program) {
          return false;
        }
      }
      if (!query) return true;

      const manager = group.coaches.find((coach) => coach.id === group.managerCoachId);
      return [
        group.name,
        group.programName ?? "",
        manager ? `${manager.firstName} ${manager.lastName}` : "",
        manager?.email ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [active, archived, groups, program, search, status]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const canManageGroup = (group: CoachGroupSummary) =>
    isAdmin || group.coaches.some((coach) => coach.id === currentUserId);

  if (groups.length === 0) {
    return (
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
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {active.length} active{active.length > 1 ? "s" : ""} · {archived.length} archivée
        {archived.length > 1 ? "s" : ""}
      </p>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Nom, programme ou responsable..."
            className="pl-9"
            aria-label="Rechercher une cohorte"
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as StatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40" aria-label="Filtrer par statut">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Actives</SelectItem>
            <SelectItem value="archived">Archivées</SelectItem>
            <SelectItem value="all">Toutes</SelectItem>
          </SelectContent>
        </Select>
        {programOptions.length > 0 ? (
          <Select
            value={program}
            onValueChange={(value) => {
              setProgram(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48" aria-label="Filtrer par programme">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les programmes</SelectItem>
              {programOptions.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
              <SelectItem value="none">Sans programme</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cohorte</TableHead>
              <TableHead className="hidden md:table-cell">Programme</TableHead>
              <TableHead className="hidden md:table-cell">Participants</TableHead>
              <TableHead className="hidden md:table-cell">Coachs</TableHead>
              <TableHead className="hidden lg:table-cell">Responsable</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="w-12 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                  Aucune cohorte ne correspond à ces filtres.
                </TableCell>
              </TableRow>
            ) : (
              visible.map((group) => {
                const manager = group.coaches.find(
                  (coach) => coach.id === group.managerCoachId
                );
                const manageable = canManageGroup(group);

                return (
                  <TableRow key={group.id}>
                    <TableCell>
                      <Link
                        href={`/coach/cohorts/${group.id}`}
                        className="font-medium hover:underline"
                      >
                        {group.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        Créée le {new Date(group.createdAt).toLocaleDateString("fr-BE")}
                      </p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {group.programName ?? (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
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
                      {manager ? (
                        `${manager.firstName} ${manager.lastName}`.trim() || manager.email
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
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
                          <DropdownMenuItem asChild>
                            <Link href={`/coach/cohorts/${group.id}`}>
                              <Settings2 className="size-4" />
                              Gérer la cohorte
                            </Link>
                          </DropdownMenuItem>
                          {manageable ? (
                            <DropdownMenuItem onSelect={() => onEdit(group)}>
                              <Pencil className="size-4" />
                              Modifier
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem onSelect={() => onAddMember(group.id)}>
                            <UserPlus className="size-4" />
                            Ajouter un participant
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => onExport(group.id)}>
                            <Download className="size-4" />
                            Exporter
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => onCopyCalendar(group.id, group.name)}
                          >
                            <CalendarDays className="size-4" />
                            Copier l’agenda
                          </DropdownMenuItem>
                          {manageable ? (
                            <>
                              <DropdownMenuItem onSelect={() => onAddCoach(group.id)}>
                                <GraduationCap className="size-4" />
                                Attribuer un coach
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => onSetManager(group.id)}>
                                <UserCog className="size-4" />
                                Définir le responsable
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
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
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => onDelete(group.id, group.name)}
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
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <LocalPagination
        currentPage={safePage}
        pageCount={pageCount}
        totalCount={filtered.length}
        pageSize={PAGE_SIZE}
        itemLabel="cohortes"
        onPageChange={setPage}
      />
    </div>
  );
}
