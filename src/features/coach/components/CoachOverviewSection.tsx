"use client";

import { AlertTriangle, ArrowRight, CalendarClock, FolderKanban, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CoachParticipantsTable } from "./CoachParticipantsTable";
import type { CoachGroupSummary, CoachUserSummary } from "@/types/coach";
import type { CoachPrioritySection } from "@/features/coach/utils";

function Stat({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: typeof Users;
}) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-3xl font-black tracking-tight">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function CoachOverviewSection({
  users,
  groups,
  prioritySections,
  onOpenUser,
  onNavigate,
}: {
  users: CoachUserSummary[];
  groups: CoachGroupSummary[];
  prioritySections: CoachPrioritySection[];
  onOpenUser: (userId: number, jobId?: string | null) => void;
  onNavigate: (section: "participants" | "cohorts") => void;
}) {
  const due = prioritySections.find((section) => section.id === "due")?.total ?? 0;
  const interviews = prioritySections.find((section) => section.id === "interviews")?.total ?? 0;
  const inactive = prioritySections.find((section) => section.id === "inactive")?.total ?? 0;
  const pending = prioritySections.flatMap((section) => section.items).slice(0, 6);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Participants"
          value={users.length}
          detail="Dans votre périmètre."
          icon={Users}
        />
        <Stat label="Relances" value={due} detail="À traiter aujourd'hui." icon={AlertTriangle} />
        <Stat
          label="Entretiens"
          value={interviews}
          detail="Prochaines échéances."
          icon={CalendarClock}
        />
        <Stat
          label="Sans activité"
          value={inactive}
          detail="Depuis 14 jours ou plus."
          icon={FolderKanban}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-3 border-b">
            <div>
              <CardTitle className="text-base">À traiter</CardTitle>
              <CardDescription>Les prochains suivis à reprendre.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate("participants")}
            >
              Tout voir
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {pending.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                Rien d&apos;urgent pour le moment.
              </p>
            ) : (
              <div className="divide-y">
                {pending.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-muted/40"
                    onClick={() => onOpenUser(item.userId, item.jobId)}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.userName}</p>
                      <p className="truncate text-xs text-muted-foreground">{item.summary}</p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {item.badgeLabel}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-3 border-b">
            <div>
              <CardTitle className="text-base">Cohortes</CardTitle>
              <CardDescription>{groups.length} au total.</CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("cohorts")}>
              Gérer
              <ArrowRight className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {groups.slice(0, 5).map((group) => (
              <div
                key={group.id}
                className="flex items-center justify-between gap-2 border-b px-5 py-3 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{group.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {group.members.length} participant{group.members.length > 1 ? "s" : ""}
                  </p>
                </div>
                <Badge variant={group.archivedAt ? "outline" : "success"}>
                  {group.archivedAt ? "Archivée" : "Active"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="border-b">
          <CardTitle className="text-base">Participants</CardTitle>
          <CardDescription>Accès direct aux fiches et aux actions de suivi.</CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          <CoachParticipantsTable users={users} onOpenUser={onOpenUser} compact />
        </CardContent>
      </Card>
    </div>
  );
}
