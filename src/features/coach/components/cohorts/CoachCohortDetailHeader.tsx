"use client";

import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Download,
  FolderKanban,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { CoachGroupSummary } from "@/types/coach";

interface CoachCohortDetailHeaderProps {
  group: CoachGroupSummary;
  canManage: boolean;
  onEdit: () => void;
  onExport: () => void;
  onArchive: (archived: boolean) => void;
  onDelete: () => void;
}

export function CoachCohortDetailHeader({
  group,
  canManage,
  onEdit,
  onExport,
  onArchive,
  onDelete,
}: CoachCohortDetailHeaderProps) {
  const manager = group.coaches.find((coach) => coach.id === group.managerCoachId) ?? null;

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderKanban className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight">{group.name}</h1>
              {group.archivedAt ? (
                <Badge variant="outline">Archivée</Badge>
              ) : (
                <Badge variant="success">Active</Badge>
              )}
              {group.programName ? (
                <Badge variant="secondary">{group.programName}</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Responsable : {manager ? getCoachUserDisplayName(manager) : "non défini"} · Créée le{" "}
              {formatCoachDate(group.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild type="button" variant="outline" className="gap-2">
            <Link href="/coach?section=cohorts">Retour aux cohortes</Link>
          </Button>
          <Button type="button" variant="outline" onClick={onExport} className="gap-2">
            <Download className="size-4" />
            Exporter
          </Button>
          {canManage ? (
            <>
              <Button type="button" variant="outline" onClick={onEdit} className="gap-2">
                <Pencil className="size-4" />
                Modifier
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => onArchive(!group.archivedAt)}
                className="gap-2"
              >
                {group.archivedAt ? (
                  <ArchiveRestore className="size-4" />
                ) : (
                  <Archive className="size-4" />
                )}
                {group.archivedAt ? "Réactiver" : "Archiver"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onDelete}
                className="gap-2 text-destructive"
              >
                <Trash2 className="size-4" />
                Supprimer
              </Button>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
