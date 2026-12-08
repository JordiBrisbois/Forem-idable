"use client";

import {
  ArrowRight,
  FileWarning,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCoachDate, getCoachUserDisplayName } from "@/features/coach/utils";
import type { AdminAuditLog } from "@/features/admin/adminApi";
import type { AdminSectionId } from "./AdminSectionNav";

function Stat({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: typeof Users;
}) {
  return (
    <Card className="min-w-0 border-border/60 shadow-sm">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 text-3xl font-black tracking-tight">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function AdminOverviewSection({
  counts,
  auditLogs,
  onNavigate,
}: {
  counts: {
    users: number;
    beneficiaries: number;
    coaches: number;
    groups: number;
    pendingDeletions: number;
    activeKeys: number;
    legalHolds: number;
  };
  auditLogs: AdminAuditLog[];
  onNavigate: (section: AdminSectionId) => void;
}) {
  const quickLinks: Array<{
    id: AdminSectionId;
    label: string;
    description: string;
    icon: typeof Users;
  }> = [
    {
      id: "utilisateurs",
      label: "Utilisateurs",
      description: "Rôles, profils, cohortes et activité.",
      icon: UsersRound,
    },
    {
      id: "cohortes",
      label: "Cohortes",
      description: "Membres, coachs, limites IA et pools.",
      icon: Users,
    },
    {
      id: "ia",
      label: "Conseil CV",
      description: "Plans, quotas, consommation et coûts.",
      icon: Sparkles,
    },
    {
      id: "audit",
      label: "Audit",
      description: "Journal des actions sensibles.",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Comptes"
          value={counts.users}
          description={`${counts.beneficiaries} bénéficiaires · ${counts.coaches} coachs`}
          icon={UserRound}
        />
        <Stat
          title="Cohortes actives"
          value={counts.groups}
          description="Cohortes et promotions suivies."
          icon={Users}
        />
        <Stat
          title="Suppressions"
          value={counts.pendingDeletions}
          description="Demandes en attente de décision."
          icon={FileWarning}
        />
        <Stat
          title="Conformité"
          value={counts.legalHolds}
          description={`${counts.activeKeys} clés API actives.`}
          icon={ShieldCheck}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {quickLinks.map((link) => (
          <Card key={link.id} className="border-border/60 shadow-sm">
            <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
              <div>
                <span className="mb-2 flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <link.icon className="size-4" />
                </span>
                <p className="font-semibold">{link.label}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{link.description}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-fit px-2"
                onClick={() => onNavigate(link.id)}
              >
                Ouvrir
                <ArrowRight className="size-3.5" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b">
          <div>
            <CardTitle className="text-base">Activité récente</CardTitle>
            <CardDescription>Dernières actions sensibles journalisées.</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigate("audit")}>
            Tout voir
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {auditLogs.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">Aucune activité récente.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Acteur</TableHead>
                  <TableHead className="hidden md:table-cell">Cible</TableHead>
                  <TableHead className="hidden sm:table-cell">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.slice(0, 6).map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {entry.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {entry.actor ? getCoachUserDisplayName(entry.actor) : "Système"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {entry.targetUser ? getCoachUserDisplayName(entry.targetUser) : "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      {formatCoachDate(entry.createdAt, true)}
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
