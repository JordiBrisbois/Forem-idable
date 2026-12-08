"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, UserMinus, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LocalPagination } from "@/components/ui/local-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CoachStageBadge } from "@/features/coach/components/CoachStageBadge";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachUserSummary } from "@/types/coach";

interface CoachCohortMembersCardProps {
  members: CoachUserSummary[];
  onAddMember: () => void;
  onRemoveMember: (member: CoachUserSummary) => void;
  canManage: boolean;
  stageLabels?: Record<string, string>;
}

const PAGE_SIZE = 10;

export function CoachCohortMembersCard({
  members,
  onAddMember,
  onRemoveMember,
  canManage,
  stageLabels,
}: CoachCohortMembersCardProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return members;
    return members.filter((member) =>
      [getCoachUserDisplayName(member), member.email]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [members, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>Participants</CardTitle>
          <CardDescription>
            {members.length} participant{members.length > 1 ? "s" : ""} dans cette cohorte.
          </CardDescription>
        </div>
        {canManage ? (
          <Button type="button" onClick={onAddMember} className="gap-2">
            <UserPlus className="size-4" />
            Ajouter un participant
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {members.length === 0 ? (
          <Empty className="rounded-xl border border-dashed p-8">
            <EmptyHeader>
              <EmptyTitle>Aucun participant</EmptyTitle>
              <EmptyDescription>
                Ajoutez des participants pour commencer le suivi de cette cohorte.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Nom ou email..."
                className="pl-9"
                aria-label="Rechercher un participant de la cohorte"
              />
            </div>

            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Participant</TableHead>
                    <TableHead>Étape</TableHead>
                    <TableHead className="hidden md:table-cell">Candidatures</TableHead>
                    <TableHead className="hidden lg:table-cell">Relances</TableHead>
                    <TableHead className="hidden xl:table-cell">Dernière activité</TableHead>
                    <TableHead className="w-12 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                        Aucun participant ne correspond à cette recherche.
                      </TableCell>
                    </TableRow>
                  ) : (
                    visible.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <Link
                            href={`/coach/participants/${member.id}`}
                            className="font-medium hover:underline"
                          >
                            {getCoachUserDisplayName(member)}
                          </Link>
                          <p className="text-xs text-muted-foreground">{member.email}</p>
                        </TableCell>
                        <TableCell>
                          <CoachStageBadge
                            stage={member.beneficiaryStage}
                            label={stageLabels?.[member.beneficiaryStage]}
                          />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {member.applicationCount}
                          {member.dueCount > 0 ? (
                            <Badge variant="warning" className="ml-2">
                              {member.dueCount} à relancer
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {member.dueCount}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                          {formatCoachDate(member.lastSeenAt, true)}
                        </TableCell>
                        <TableCell className="text-right">
                          {canManage ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Retirer ${getCoachUserDisplayName(member)} de la cohorte`}
                              onClick={() => onRemoveMember(member)}
                            >
                              <UserMinus className="size-4" />
                            </Button>
                          ) : null}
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
              itemLabel="participants"
              onPageChange={setPage}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
