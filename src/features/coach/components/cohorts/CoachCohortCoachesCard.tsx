"use client";

import { Crown, GraduationCap, UserMinus } from "lucide-react";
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
import { getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachGroupSummary } from "@/types/coach";

interface CoachCohortCoachesCardProps {
  group: CoachGroupSummary;
  onAddCoach: () => void;
  onSetManager: (coachId: number) => void;
  onRemoveCoach: (coach: CoachGroupSummary["coaches"][number]) => void;
  canManage: boolean;
}

export function CoachCohortCoachesCard({
  group,
  onAddCoach,
  onSetManager,
  onRemoveCoach,
  canManage,
}: CoachCohortCoachesCardProps) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>Coachs</CardTitle>
          <CardDescription>
            {group.coaches.length} coach{group.coaches.length > 1 ? "s" : ""} · un seul
            responsable, sans droit exclusif.
          </CardDescription>
        </div>
        {canManage ? (
          <Button type="button" onClick={onAddCoach} className="gap-2">
            <GraduationCap className="size-4" />
            Attribuer un coach
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {group.coaches.length === 0 ? (
          <Empty className="rounded-xl border border-dashed p-8">
            <EmptyHeader>
              <EmptyTitle>Aucun coach</EmptyTitle>
              <EmptyDescription>
                Attribuez au moins un coach pour encadrer cette cohorte.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {group.coaches.map((coach) => {
              const isManager = coach.id === group.managerCoachId;
              return (
                <li
                  key={coach.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {getCoachUserDisplayName(coach)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{coach.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isManager ? (
                      <Badge variant="info" className="gap-1">
                        <Crown className="size-3" />
                        Responsable
                      </Badge>
                    ) : null}
                    {canManage && !isManager ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onSetManager(coach.id)}
                      >
                        Définir responsable
                      </Button>
                    ) : null}
                    {canManage ? (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Retirer ${getCoachUserDisplayName(coach)} de la cohorte`}
                        onClick={() => onRemoveCoach(coach)}
                      >
                        <UserMinus className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
