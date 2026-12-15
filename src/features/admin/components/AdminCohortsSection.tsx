"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminCohortsTable } from "@/features/admin/components/AdminCohortsTable";
import { AdminCohortSheet } from "@/features/admin/components/AdminCohortSheet";
import { labels } from "@/features/labels";
import type { CoachGroupSummary } from "@/types/coach";

interface AdminCohortsSectionProps {
  groups: CoachGroupSummary[];
}

export function AdminCohortsSection({ groups }: AdminCohortsSectionProps) {
  const [search, setSearch] = useState("");
  const [detailGroup, setDetailGroup] = useState<CoachGroupSummary | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return groups;

    return groups.filter((group) => {
      const manager = group.coaches.find((coach) => coach.id === group.managerCoachId);
      return [
        group.name,
        group.programName ?? "",
        manager ? `${manager.firstName} ${manager.lastName}` : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [groups, search]);

  const activeCount = groups.filter((group) => !group.archivedAt).length;

  return (
    <Card className="gap-4 border-border/60 bg-card py-0">
      <CardHeader className="border-b border-border/60 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">{labels.cohortPlural}</CardTitle>
            <CardDescription>
              Supervision en lecture seule : {activeCount} active
              {activeCount > 1 ? "s" : ""} sur {groups.length}. La création et la gestion des
              membres se font dans l’espace coaching.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 p-5">
        {groups.length > 0 ? (
          <div className="relative min-w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom, programme ou responsable..."
              className="pl-9"
              aria-label="Rechercher une cohorte"
            />
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border">
          <AdminCohortsTable groups={filtered} onOpenDetail={setDetailGroup} />
        </div>

        {groups.length > 0 && filtered.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            Aucune cohorte ne correspond à cette recherche.
          </p>
        ) : null}
      </CardContent>

      <AdminCohortSheet
        group={detailGroup}
        onOpenChange={(open) => !open && setDetailGroup(null)}
      />
    </Card>
  );
}
