"use client";

import Link from "next/link";
import { ArrowUpRight, GraduationCap, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { groupMemberLabel } from "@/features/admin/components/adminCohortUtils";
import { formatCoachDate } from "@/features/coach/utils";
import type { CoachGroupSummary } from "@/types/coach";

interface AdminCohortsTableProps {
  groups: CoachGroupSummary[];
  onOpenDetail: (group: CoachGroupSummary) => void;
}

export function AdminCohortsTable({ groups, onOpenDetail }: AdminCohortsTableProps) {
  if (groups.length === 0) {
    return (
      <div className="p-5">
        <Empty className="rounded-xl border border-dashed p-8">
          <EmptyHeader>
            <EmptyTitle>Aucune cohorte</EmptyTitle>
            <EmptyDescription>
              Les cohortes se créent depuis l’espace coaching. Elles apparaîtront ici dès la
              première création.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cohorte</TableHead>
            <TableHead className="hidden sm:table-cell">Programme</TableHead>
            <TableHead>Membres</TableHead>
            <TableHead className="hidden md:table-cell">Coachs</TableHead>
            <TableHead className="hidden lg:table-cell">Responsable</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead className="w-12 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => {
            const manager = group.coaches.find((coach) => coach.id === group.managerCoachId);
            return (
              <TableRow
                key={group.id}
                className="cursor-pointer"
                onClick={() => onOpenDetail(group)}
              >
                <TableCell>
                  <p className="font-medium">{group.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Créée le {formatCoachDate(group.createdAt)}
                  </p>
                </TableCell>
                <TableCell className="hidden sm:table-cell text-sm">
                  {group.programName ?? <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    <Users data-icon="inline-start" />
                    {group.members.length}
                  </Badge>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <Badge variant="secondary">
                    <GraduationCap data-icon="inline-start" />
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
                <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
                  <Button asChild variant="ghost" size="icon-sm" aria-label={`Gérer ${group.name}`}>
                    <Link href={`/coach/cohorts/${group.id}`}>
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
