"use client";

import { CalendarDays, CalendarPlus, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachUserSummary } from "@/types/coach";

export function CoachCalendarSection({
  users,
  onOpenUser,
  onCopyCalendar,
}: {
  users: CoachUserSummary[];
  onOpenUser: (userId: number) => void;
  onCopyCalendar: () => void;
}) {
  const interviews = users
    .flatMap((user) =>
      user.applications
        .filter((application) => application.interviewAt)
        .map((application) => ({
          userId: user.id,
          participant: getCoachUserDisplayName(user),
          cohort: user.groupNames[0] ?? "—",
          title: application.job.title,
          company: application.job.company,
          at: application.interviewAt!,
        }))
    )
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Calendrier</h2>
          <p className="text-sm text-muted-foreground">
            Entretiens à venir et abonnement agenda.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onCopyCalendar} className="gap-2">
          <CalendarPlus className="size-4" />
          Copier le lien d&apos;agenda
        </Button>
      </div>

      <Card className="overflow-hidden border-border/60 shadow-sm">
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="size-4 text-primary" />
            Prochains entretiens
          </CardTitle>
          <CardDescription>
            Les entretiens sont alimentés par les candidatures et se synchronisent via le flux ICS.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {interviews.length === 0 ? (
            <div className="p-5">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>Aucun entretien à venir</EmptyTitle>
                  <EmptyDescription>
                    Les entretiens planifiés dans les candidatures apparaîtront ici.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Participant</TableHead>
                  <TableHead>Poste</TableHead>
                  <TableHead className="hidden md:table-cell">Cohorte</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {interviews.map((entry) => (
                  <TableRow key={`${entry.userId}-${entry.at}-${entry.title}`}>
                    <TableCell className="whitespace-nowrap font-medium">
                      {formatCoachDate(entry.at, true)}
                    </TableCell>
                    <TableCell>{entry.participant}</TableCell>
                    <TableCell>
                      <p className="font-medium">{entry.title}</p>
                      <p className="text-xs text-muted-foreground">{entry.company}</p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline">{entry.cohort}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Ouvrir ${entry.participant}`}
                        onClick={() => onOpenUser(entry.userId)}
                      >
                        <ExternalLink className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
