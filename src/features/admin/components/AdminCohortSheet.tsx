"use client";

import Link from "next/link";
import { ArrowUpRight, Crown } from "lucide-react";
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
import { groupMemberLabel } from "@/features/admin/components/adminCohortUtils";
import { formatCoachDate } from "@/features/coach/utils";
import type { CoachGroupSummary } from "@/types/coach";

interface AdminCohortSheetProps {
  group: CoachGroupSummary | null;
  onOpenChange: (open: boolean) => void;
}

export function AdminCohortSheet({ group, onOpenChange }: AdminCohortSheetProps) {
  const manager = group?.coaches.find((coach) => coach.id === group.managerCoachId) ?? null;

  return (
    <Sheet open={Boolean(group)} onOpenChange={onOpenChange}>
      <SheetPanel size="lg">
        {group ? (
          <>
            <SheetPanelHeader>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-lg">{group.name}</SheetTitle>
                {group.archivedAt ? (
                  <Badge variant="outline">Archivée</Badge>
                ) : (
                  <Badge variant="success">Active</Badge>
                )}
                {group.programName ? <Badge variant="secondary">{group.programName}</Badge> : null}
              </div>
              <p className="text-sm text-muted-foreground">
                Créée le {formatCoachDate(group.createdAt)} par{" "}
                {`${group.createdBy.firstName} ${group.createdBy.lastName}`.trim() ||
                  group.createdBy.email}
              </p>
            </SheetPanelHeader>

            <SheetPanelBody className="flex flex-col gap-4">
              <SheetPanelSection
                title="Responsable"
                description="Libellé indicatif, sans droit exclusif."
              >
                {manager ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="info" className="gap-1">
                      <Crown data-icon="inline-start" />
                      {groupMemberLabel(manager)}
                    </Badge>
                    <span className="truncate text-xs text-muted-foreground">{manager.email}</span>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Aucun responsable désigné.</p>
                )}
              </SheetPanelSection>

              <SheetPanelSection title={`Coachs (${group.coaches.length})`}>
                {group.coaches.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun coach.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {group.coaches.map((coach) => (
                      <li
                        key={coach.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-sm">{groupMemberLabel(coach)}</span>
                        {coach.id === group.managerCoachId ? (
                          <Badge variant="info">Responsable</Badge>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </SheetPanelSection>

              <SheetPanelSection title={`Membres (${group.members.length})`}>
                {group.members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun membre.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {group.members.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-sm">{groupMemberLabel(member)}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {member.email}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </SheetPanelSection>
            </SheetPanelBody>

            <SheetPanelFooter>
              <Button asChild className="w-full">
                <Link href={`/coach/cohorts/${group.id}`}>
                  <ArrowUpRight data-icon="inline-start" />
                  Gérer dans l’espace coach
                </Link>
              </Button>
            </SheetPanelFooter>
          </>
        ) : null}
      </SheetPanel>
    </Sheet>
  );
}
