"use client";

import { BellRing, Briefcase, GraduationCap, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { CoachUserSummary } from "@/types/coach";

interface CoachCohortStatsProps {
  members: CoachUserSummary[];
  coachCount: number;
}

function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: number;
}) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </span>
        <div>
          <p className="text-2xl font-black tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function CoachCohortStats({ members, coachCount }: CoachCohortStatsProps) {
  const totalApplications = members.reduce((sum, entry) => sum + entry.applicationCount, 0);
  const totalDue = members.reduce((sum, entry) => sum + entry.dueCount, 0);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile icon={Users} label="Participants" value={members.length} />
      <StatTile icon={GraduationCap} label="Coachs" value={coachCount} />
      <StatTile icon={Briefcase} label="Candidatures" value={totalApplications} />
      <StatTile icon={BellRing} label="Relances dues" value={totalDue} />
    </div>
  );
}
