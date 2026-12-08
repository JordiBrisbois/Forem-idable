"use client";

import { useMemo, useState } from "react";
import { Crown, GraduationCap, Search, ShieldPlus } from "lucide-react";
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
import { AdminCoachSheet } from "@/features/admin/components/AdminCoachSheet";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

interface CoachAdminSectionProps {
  coaches: CoachUserSummary[];
  groups: CoachGroupSummary[];
  promotableUsers: CoachUserSummary[];
  isPromoteCoachOpen: boolean;
  onPromoteCoachOpenChange: (open: boolean) => void;
  onPromoteCoach: (userId: number) => void;
  onDemoteCoach: (userId: number) => void;
  onOpenCreateCoach: () => void;
}

const PAGE_SIZE = 8;

export function CoachAdminSection({
  coaches,
  groups,
  promotableUsers,
  isPromoteCoachOpen,
  onPromoteCoachOpenChange,
  onPromoteCoach,
  onDemoteCoach,
  onOpenCreateCoach,
}: CoachAdminSectionProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sheetCoach, setSheetCoach] = useState<CoachUserSummary | null>(null);
  const [demotionTarget, setDemotionTarget] = useState<CoachUserSummary | null>(null);

  const demotionSummary = useMemo(() => {
    if (!demotionTarget) return null;
    return {
      coachedGroups: groups
        .filter((group) => group.coaches.some((coach) => coach.id === demotionTarget.id))
        .map((group) => group.name),
      managedGroups: groups
        .filter((group) => group.managerCoachId === demotionTarget.id)
        .map((group) => group.name),
    };
  }, [demotionTarget, groups]);

  const filteredCoaches = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return coaches;

    return coaches.filter((entry) =>
      [entry.firstName, entry.lastName, entry.email]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch)
    );
  }, [coaches, search]);

  const pageCount = Math.max(1, Math.ceil(filteredCoaches.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleCoaches = filteredCoaches.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <Card className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">Coachs</CardTitle>
            <CardDescription>
              Accès coach, promotions et rétrogradations. Cliquez une ligne pour le détail.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onOpenCreateCoach}>
              <ShieldPlus data-icon="inline-start" />
              Créer un coach
            </Button>
            <Button type="button" onClick={() => onPromoteCoachOpenChange(true)}>
              <ShieldPlus data-icon="inline-start" />
              Promouvoir
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 px-5 pb-5">
        <div className="relative min-w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Nom ou email..."
            className="pl-9"
            aria-label="Rechercher un coach"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Coach</TableHead>
                <TableHead className="hidden md:table-cell">Cohortes coachées</TableHead>
                <TableHead className="hidden lg:table-cell">Responsable de</TableHead>
                <TableHead className="hidden xl:table-cell">Dernière action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleCoaches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    Aucun coach pour l’instant.
                  </TableCell>
                </TableRow>
              ) : (
                visibleCoaches.map((entry) => {
                  const coachedGroups = groups
                    .filter((group) => group.coaches.some((coach) => coach.id === entry.id))
                    .map((group) => group.name);
                  const managedGroups = groups
                    .filter((group) => group.managerCoachId === entry.id)
                    .map((group) => group.name);

                  return (
                    <TableRow
                      key={entry.id}
                      className="cursor-pointer"
                      onClick={() => setSheetCoach(entry)}
                    >
                      <TableCell>
                        <p className="font-medium">{getCoachUserDisplayName(entry)}</p>
                        <p className="text-xs text-muted-foreground">{entry.email}</p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {coachedGroups.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {coachedGroups.map((name) => (
                              <Badge key={name} variant="outline">
                                <GraduationCap data-icon="inline-start" />
                                {name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Aucune</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {managedGroups.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {managedGroups.map((name) => (
                              <Badge key={name} variant="info">
                                <Crown data-icon="inline-start" />
                                {name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                        {formatCoachDate(entry.lastCoachActionAt, true)}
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
          totalCount={filteredCoaches.length}
          pageSize={PAGE_SIZE}
          itemLabel="coachs"
          compact
          onPageChange={setPage}
        />
      </CardContent>

      <AdminCoachSheet
        coach={sheetCoach}
        groups={groups}
        onOpenChange={(open) => !open && setSheetCoach(null)}
        onDemote={(coach) => {
          setSheetCoach(null);
          setDemotionTarget(coach);
        }}
      />

      <UserPickerDialog
        open={isPromoteCoachOpen}
        onOpenChange={onPromoteCoachOpenChange}
        title="Promouvoir un utilisateur en coach"
        description="Seuls les comptes utilisateur classiques sont proposés ici."
        users={promotableUsers}
        onSelect={(entry) => onPromoteCoach(entry.id)}
      />

      <Dialog
        open={Boolean(demotionTarget)}
        onOpenChange={(open) => !open && setDemotionTarget(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Rétrograder ce coach ?</DialogTitle>
            <DialogDescription>
              {demotionTarget
                ? `${demotionTarget.email} perdra son rôle coach, ses attributions de cohorte et ses éventuels rôles de responsable.`
                : "Ce coach perdra son rôle."}
            </DialogDescription>
          </DialogHeader>
          {demotionSummary ? (
            <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
              <div>
                <p className="font-medium text-foreground">Cohortes attribuées</p>
                <p>
                  {demotionSummary.coachedGroups.length > 0
                    ? demotionSummary.coachedGroups.join(" • ")
                    : "Aucune cohorte attribuée"}
                </p>
              </div>
              <div>
                <p className="font-medium text-foreground">Cohortes dont il est responsable</p>
                <p>
                  {demotionSummary.managedGroups.length > 0
                    ? demotionSummary.managedGroups.join(" • ")
                    : "Aucune cohorte"}
                </p>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDemotionTarget(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!demotionTarget) return;
                onDemoteCoach(demotionTarget.id);
                setDemotionTarget(null);
              }}
            >
              Confirmer la rétrogradation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
