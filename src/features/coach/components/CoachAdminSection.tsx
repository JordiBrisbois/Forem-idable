"use client";

import { useMemo, useState } from "react";
import { MoreHorizontal, ShieldPlus, ShieldX } from "lucide-react";
import { UserPickerDialog } from "@/components/coach/UserPickerDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { LocalPagination } from "@/components/ui/local-pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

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
  const [demotionTargetId, setDemotionTargetId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const demotionTarget = coaches.find((entry) => entry.id === demotionTargetId) ?? null;
  const demotionSummary = useMemo(() => {
    if (!demotionTarget) return null;

    const coachedGroups = groups
      .filter((group) => group.coaches.some((coach) => coach.id === demotionTarget.id))
      .map((group) => group.name);
    const managedGroups = groups
      .filter((group) => group.managerCoachId === demotionTarget.id)
      .map((group) => group.name);

    return {
      coachedGroups,
      managedGroups,
    };
  }, [demotionTarget, groups]);
  const filteredCoaches = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return coaches;

    return coaches.filter((entry) =>
      [entry.firstName, entry.lastName, entry.email].join(" ").toLowerCase().includes(normalizedSearch)
    );
  }, [coaches, search]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filteredCoaches.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visibleCoaches = useMemo(
    () => filteredCoaches.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredCoaches, safePage]
  );

  return (
    <Card className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">Administration des coachs</CardTitle>
            <CardDescription>
              Gestion des accès coach, des promotions globales et des rétrogradations.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onOpenCreateCoach}>
              <ShieldPlus data-icon="inline-start" />
              Créer un coach
            </Button>
            <Button type="button" onClick={() => onPromoteCoachOpenChange(true)}>
              <ShieldPlus data-icon="inline-start" />
              Promouvoir un coach
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-5 pb-5">
        <FieldGroup className="mb-4 gap-3">
          <Field>
            <FieldLabel htmlFor="admin-coach-search">Recherche</FieldLabel>
            <Input
              id="admin-coach-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nom ou email..."
            />
          </Field>
        </FieldGroup>
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Coach</TableHead>
                <TableHead className="hidden md:table-cell">Cohortes coachées</TableHead>
                <TableHead className="hidden lg:table-cell">Manager</TableHead>
                <TableHead className="hidden xl:table-cell">Dernière action</TableHead>
                <TableHead className="w-12 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleCoaches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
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
                    <TableRow key={entry.id}>
                      <TableCell>
                        <p className="font-medium">{getCoachUserDisplayName(entry)}</p>
                        <p className="text-xs text-muted-foreground">{entry.email}</p>
                        <Badge variant="secondary" className="mt-1">coach</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {coachedGroups.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {coachedGroups.map((name) => (
                              <Badge key={name} variant="outline">{name}</Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Aucune</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                        {managedGroups.length > 0 ? managedGroups.join(" • ") : "—"}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                        {formatCoachDate(entry.lastCoachActionAt, true)}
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
                            <DropdownMenuItem onSelect={() => setDemotionTargetId(entry.id)}>
                              <ShieldX className="size-4" />
                              Rétrograder
                            </DropdownMenuItem>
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
        {filteredCoaches.length > 0 ? (
          <div className="mt-4">
              <LocalPagination
              currentPage={safePage}
              pageCount={pageCount}
              totalCount={filteredCoaches.length}
              pageSize={pageSize}
              itemLabel="coachs"
              compact
              onPageChange={setPage}
            />
          </div>
        ) : null}
      </CardContent>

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
        onOpenChange={(open) => !open && setDemotionTargetId(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Rétrograder ce coach ?</DialogTitle>
            <DialogDescription>
              {demotionTarget
                ? `${demotionTarget.email} perdra son rôle coach, ses attributions de cohorte et ses éventuels rôles de manager.`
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
                <p className="font-medium text-foreground">Cohortes managées</p>
                <p>
                  {demotionSummary.managedGroups.length > 0
                    ? demotionSummary.managedGroups.join(" • ")
                    : "Aucune cohorte managée"}
                </p>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDemotionTargetId(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!demotionTarget) return;
                onDemoteCoach(demotionTarget.id);
                setDemotionTargetId(null);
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
