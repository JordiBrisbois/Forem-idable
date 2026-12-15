"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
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
import { CoachStageBadge } from "@/features/coach/components/CoachStageBadge";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachUserSummary } from "@/types/coach";
import { BENEFICIARY_STAGE_LABELS, type BeneficiaryStage } from "@/types/beneficiaryStage";

interface CoachParticipantsTableProps {
  users: CoachUserSummary[];
  onOpenUser: (userId: number) => void;
  compact?: boolean;
  stageLabels?: Record<string, string>;
}

const PAGE_SIZE = 10;

export function CoachParticipantsTable({
  users,
  onOpenUser,
  compact = false,
  stageLabels,
}: CoachParticipantsTableProps) {
  const [search, setSearch] = useState("");
  const [cohort, setCohort] = useState("all");
  const [stage, setStage] = useState("all");
  const [page, setPage] = useState(1);

  const cohortOptions = useMemo(
    () => Array.from(new Set(users.flatMap((user) => user.groupNames))).sort(),
    [users],
  );
  const stageOptions = useMemo(
    () => Array.from(new Set(users.map((user) => user.beneficiaryStage))).sort(),
    [users],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => {
      if (cohort !== "all" && !user.groupNames.includes(cohort)) return false;
      if (stage !== "all" && user.beneficiaryStage !== stage) return false;
      if (!query) return true;
      return [getCoachUserDisplayName(user), user.email, ...user.groupNames]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [cohort, search, stage, users]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = compact
    ? filtered.slice(0, 8)
    : filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (users.length === 0) {
    return (
      <Empty className="rounded-xl border border-dashed p-8">
        <EmptyHeader>
          <EmptyTitle>Aucun participant</EmptyTitle>
          <EmptyDescription>
            Créez une cohorte puis ajoutez des participants pour commencer le suivi.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {!compact ? (
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nom, email ou cohorte..."
              className="pl-9"
              aria-label="Rechercher un participant"
            />
          </div>
          <Select
            value={cohort}
            onValueChange={(value) => {
              setCohort(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48" aria-label="Filtrer par cohorte">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les cohortes</SelectItem>
              {cohortOptions.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={stage}
            onValueChange={(value) => {
              setStage(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-44" aria-label="Filtrer par étape">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les étapes</SelectItem>
              {stageOptions.map((value) => (
                <SelectItem key={value} value={value}>
                  {stageLabels?.[value] ??
                    BENEFICIARY_STAGE_LABELS[value as BeneficiaryStage] ??
                    value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" size="sm" className="gap-1.5">
            <SlidersHorizontal className="size-3.5" />
            Filtres
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Participant</TableHead>
              <TableHead className="hidden md:table-cell">Cohorte</TableHead>
              <TableHead>Étape</TableHead>
              <TableHead className="hidden lg:table-cell">Candidatures</TableHead>
              <TableHead className="hidden xl:table-cell">Dernière activité</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  Aucun participant ne correspond à ces filtres.
                </TableCell>
              </TableRow>
            ) : (
              visible.map((user) => (
                <TableRow
                  key={user.id}
                  className="cursor-pointer"
                  onClick={() => onOpenUser(user.id)}
                >
                  <TableCell>
                    <p className="font-medium">{getCoachUserDisplayName(user)}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {user.groupNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {user.groupNames.map((name) => (
                          <Badge key={name} variant="outline">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Non affecté</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <CoachStageBadge
                      stage={user.beneficiaryStage}
                      label={stageLabels?.[user.beneficiaryStage]}
                    />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {user.applicationCount}
                    {user.dueCount > 0 ? (
                      <Badge variant="warning" className="ml-2">
                        {user.dueCount} à relancer
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                    {formatCoachDate(user.lastSeenAt, true)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {!compact ? (
        <LocalPagination
          currentPage={safePage}
          pageCount={pageCount}
          totalCount={filtered.length}
          pageSize={PAGE_SIZE}
          itemLabel="participants"
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
