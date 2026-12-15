"use client";

import Link from "next/link";
import { Pencil, ShieldMinus, ShieldPlus, Sparkles, Trash2 } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import { isAdmin, isBeneficiary, isCoach } from "@/lib/authz";
import type { CoachGroupSummary, CoachUserSummary } from "@/types/coach";

const ROLE_LABELS: Record<string, string> = {
  user: "Bénéficiaire",
  coach: "Coach",
  admin: "Admin",
};

const PLAN_LABELS: Record<string, string> = {
  standard: "Standard",
  premium: "Premium",
};

interface AdminUserSheetProps {
  user: CoachUserSummary | null;
  groups: CoachGroupSummary[];
  currentUserId: number;
  onOpenChange: (open: boolean) => void;
  onEdit: (user: CoachUserSummary) => void;
  onSetPlan: (userId: number, plan: "standard" | "premium") => void;
  onPromoteCoach: (userId: number) => void;
  onDemoteCoach: (userId: number) => void;
  onDelete: (user: CoachUserSummary) => void;
}

export function AdminUserSheet({
  user,
  groups,
  currentUserId,
  onOpenChange,
  onEdit,
  onSetPlan,
  onPromoteCoach,
  onDemoteCoach,
  onDelete,
}: AdminUserSheetProps) {
  const coachedCohorts = user
    ? groups.filter((group) => group.coaches.some((coach) => coach.id === user.id))
    : [];
  const managedCohorts = user ? groups.filter((group) => group.managerCoachId === user.id) : [];

  return (
    <Sheet open={Boolean(user)} onOpenChange={onOpenChange}>
      <SheetPanel size="lg">
        {user ? (
          <>
            <SheetPanelHeader>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-lg">{getCoachUserDisplayName(user)}</SheetTitle>
                <Badge variant={isAdmin(user.role) ? "default" : "secondary"}>
                  {ROLE_LABELS[user.role] ?? user.role}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </SheetPanelHeader>

            <SheetPanelBody className="flex flex-col gap-4">
              <SheetPanelSection title="Profil">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Plan IA</dt>
                    <dd className="font-medium">
                      {PLAN_LABELS[user.aiPlan ?? "standard"] ?? user.aiPlan ?? "Standard"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Étape</dt>
                    <dd className="font-medium">{user.beneficiaryStage}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Dernière connexion</dt>
                    <dd className="font-medium">{formatCoachDate(user.lastSeenAt, true)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Dernière action coach</dt>
                    <dd className="font-medium">{formatCoachDate(user.lastCoachActionAt, true)}</dd>
                  </div>
                </dl>
              </SheetPanelSection>

              <SheetPanelSection title="Activité de candidature">
                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xl font-black">{user.applicationCount}</p>
                    <p className="text-xs text-muted-foreground">Candidatures</p>
                  </div>
                  <div>
                    <p className="text-xl font-black">{user.interviewCount}</p>
                    <p className="text-xs text-muted-foreground">Entretiens</p>
                  </div>
                  <div>
                    <p className="text-xl font-black">{user.dueCount}</p>
                    <p className="text-xs text-muted-foreground">Relances dues</p>
                  </div>
                  <div>
                    <p className="text-xl font-black">{user.acceptedCount}</p>
                    <p className="text-xs text-muted-foreground">Acceptées</p>
                  </div>
                </div>
              </SheetPanelSection>

              <SheetPanelSection title="Cohortes">
                <div className="flex flex-col gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Membre de</p>
                    {user.groupNames.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {user.groupNames.map((name) => (
                          <Badge key={name} variant="outline">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">Aucune</p>
                    )}
                  </div>
                  <Separator />
                  <div>
                    <p className="text-xs text-muted-foreground">Coach de</p>
                    {coachedCohorts.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {coachedCohorts.map((group) => (
                          <Badge key={group.id} variant="secondary">
                            {group.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">Aucune</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Responsable de</p>
                    {managedCohorts.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {managedCohorts.map((group) => (
                          <Badge key={group.id} variant="info">
                            {group.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">Aucune</p>
                    )}
                  </div>
                </div>
              </SheetPanelSection>

              {isBeneficiary(user.role) ? (
                <Link
                  href={`/coach/participants/${user.id}`}
                  className="text-sm text-primary underline-offset-4 hover:underline"
                >
                  Ouvrir la fiche de suivi
                </Link>
              ) : null}
            </SheetPanelBody>

            <SheetPanelFooter className="flex-wrap">
              <Button type="button" variant="outline" onClick={() => onEdit(user)}>
                <Pencil data-icon="inline-start" />
                Modifier
              </Button>
              {isBeneficiary(user.role) ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    onSetPlan(user.id, user.aiPlan === "premium" ? "standard" : "premium")
                  }
                >
                  <Sparkles data-icon="inline-start" />
                  {user.aiPlan === "premium" ? "Repasser Standard" : "Passer Premium"}
                </Button>
              ) : null}
              {isBeneficiary(user.role) ? (
                <Button type="button" variant="outline" onClick={() => onPromoteCoach(user.id)}>
                  <ShieldPlus data-icon="inline-start" />
                  Promouvoir coach
                </Button>
              ) : null}
              {isCoach(user.role) ? (
                <Button type="button" variant="outline" onClick={() => onDemoteCoach(user.id)}>
                  <ShieldMinus data-icon="inline-start" />
                  Rétrograder
                </Button>
              ) : null}
              {user.id !== currentUserId ? (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => onDelete(user)}
                >
                  <Trash2 data-icon="inline-start" />
                  Supprimer
                </Button>
              ) : null}
            </SheetPanelFooter>
          </>
        ) : null}
      </SheetPanel>
    </Sheet>
  );
}
