"use client";

import { AlertCircle, CalendarClock, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { JobApplication } from "@/types/application";
import { isFollowUpPending } from "@/features/applications/utils";

interface ApplicationsNextActionsProps {
  applications: JobApplication[];
  now: Date;
  onOpenDetails: (jobId: string) => void;
}

const STALE_DAYS = 14;

function daysUntil(date: string, now: Date): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * "What should I do now?" — due follow-ups, upcoming interviews and applications
 * that have not moved for two weeks. Deliberately compact: three lists, each
 * capped, with a direct link to the existing details sheet.
 */
export function ApplicationsNextActions({
  applications,
  now,
  onOpenDetails,
}: ApplicationsNextActionsProps) {
  const due = applications
    .filter(
      (entry) =>
        entry.followUpEnabled &&
        isFollowUpPending(entry.status) &&
        new Date(entry.followUpDueAt).getTime() <= now.getTime()
    )
    .sort(
      (a, b) => new Date(a.followUpDueAt).getTime() - new Date(b.followUpDueAt).getTime()
    )
    .slice(0, 3);

  const interviews = applications
    .filter((entry) => {
      if (!entry.interviewAt || entry.status === "accepted" || entry.status === "rejected") {
        return false;
      }
      const days = daysUntil(entry.interviewAt, now);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => new Date(a.interviewAt ?? 0).getTime() - new Date(b.interviewAt ?? 0).getTime())
    .slice(0, 3);

  const stale = applications
    .filter((entry) => {
      if (!isFollowUpPending(entry.status)) return false;
      if (due.some((candidate) => candidate.job.id === entry.job.id)) return false;
      if (interviews.some((candidate) => candidate.job.id === entry.job.id)) return false;
      return daysUntil(entry.updatedAt, now) <= -STALE_DAYS;
    })
    .slice(0, 3);

  if (due.length === 0 && interviews.length === 0 && stale.length === 0) {
    return null;
  }

  return (
    <Card className="border-primary/20 bg-primary/[0.03]">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">À faire maintenant</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-3">
        <ActionList
          icon={AlertCircle}
          title="Relances dues"
          empty="Aucune relance en retard."
          items={due.map((entry) => ({
            id: entry.job.id,
            label: `${entry.job.title} · ${entry.job.company || "Entreprise non précisée"}`,
            hint: `depuis le ${new Date(entry.followUpDueAt).toLocaleDateString("fr-BE")}`,
            onOpen: () => onOpenDetails(entry.job.id),
          }))}
        />
        <ActionList
          icon={CalendarClock}
          title="Entretiens cette semaine"
          empty="Aucun entretien dans les 7 jours."
          items={interviews.map((entry) => ({
            id: entry.job.id,
            label: `${entry.job.title} · ${entry.job.company || "Entreprise non précisée"}`,
            hint: new Date(entry.interviewAt ?? "").toLocaleDateString("fr-BE", {
              weekday: "short",
              day: "numeric",
              month: "short",
            }),
            onOpen: () => onOpenDetails(entry.job.id),
          }))}
        />
        <ActionList
          icon={Clock}
          title="Sans mouvement"
          empty="Tout a bougé récemment."
          items={stale.map((entry) => ({
            id: entry.job.id,
            label: `${entry.job.title} · ${entry.job.company || "Entreprise non précisée"}`,
            hint: `dernier changement il y a ${Math.abs(daysUntil(entry.updatedAt, now))} j`,
            onOpen: () => onOpenDetails(entry.job.id),
          }))}
        />
      </CardContent>
    </Card>
  );
}

function ActionList({
  icon: Icon,
  title,
  empty,
  items,
}: {
  icon: typeof AlertCircle;
  title: string;
  empty: string;
  items: Array<{ id: string; label: string; hint: string; onOpen: () => void }>;
}) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4 text-primary" aria-hidden />
        {title}
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full flex-col items-start gap-0.5 px-2 py-1.5 text-left"
                onClick={item.onOpen}
              >
                <span className="line-clamp-1 text-xs font-medium">{item.label}</span>
                <span className="text-[11px] text-muted-foreground">{item.hint}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
