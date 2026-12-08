"use client";

import { Crown, GraduationCap, ShieldMinus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import {
  SheetPanel,
  SheetPanelBody,
  SheetPanelFooter,
  SheetPanelHeader,
  SheetPanelSection,
  SheetTitle,
} from "@/components/ui/sheet-panel";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

interface AdminCoachSheetProps {
  coach: CoachUserSummary | null;
  groups: CoachGroupSummary[];
  onOpenChange: (open: boolean) => void;
  onDemote: (coach: CoachUserSummary) => void;
}

export function AdminCoachSheet({ coach, groups, onOpenChange, onDemote }: AdminCoachSheetProps) {
  const coachedCohorts = coach
    ? groups.filter((group) => group.coaches.some((entry) => entry.id === coach.id))
    : [];
  const managedCohorts = coach
    ? groups.filter((group) => group.managerCoachId === coach.id)
    : [];

  return (
    <Sheet open={Boolean(coach)} onOpenChange={onOpenChange}>
      <SheetPanel size="lg">
        {coach ? (
          <>
            <SheetPanelHeader>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-lg">{getCoachUserDisplayName(coach)}</SheetTitle>
                <Badge variant="secondary">Coach</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{coach.email}</p>
            </SheetPanelHeader>

            <SheetPanelBody className="flex flex-col gap-4">
              <SheetPanelSection title="Dernière action">
                <p className="text-sm">{formatCoachDate(coach.lastCoachActionAt, true)}</p>
                <p className="text-xs text-muted-foreground">
                  Dernière connexion : {formatCoachDate(coach.lastSeenAt, true)}
                </p>
              </SheetPanelSection>

              <SheetPanelSection title={`Cohortes coachées (${coachedCohorts.length})`}>
                {coachedCohorts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune cohorte.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {coachedCohorts.map((group) => (
                      <li
                        key={group.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-sm">{group.name}</span>
                        {group.managerCoachId === coach.id ? (
                          <Badge variant="info" className="gap-1">
                            <Crown data-icon="inline-start" />
                            Responsable
                          </Badge>
                        ) : (
                          <GraduationCap className="size-4 text-muted-foreground" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </SheetPanelSection>

              <SheetPanelSection
                title={`Cohortes dont il est responsable (${managedCohorts.length})`}
                description="Libellé indicatif : tout coach de la cohorte peut la gérer."
              >
                {managedCohorts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune.</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {managedCohorts.map((group) => (
                      <Badge key={group.id} variant="outline">
                        {group.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </SheetPanelSection>
            </SheetPanelBody>

            <SheetPanelFooter>
              <Button
                type="button"
                variant="outline"
                className="w-full text-destructive"
                onClick={() => onDemote(coach)}
              >
                <ShieldMinus data-icon="inline-start" />
                Rétrograder en bénéficiaire
              </Button>
            </SheetPanelFooter>
          </>
        ) : null}
      </SheetPanel>
    </Sheet>
  );
}
