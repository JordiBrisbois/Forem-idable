"use client";

import Link from "next/link";
import { Download, ExternalLink, FileKey2, FilePenLine, FileSpreadsheet, GitBranch, MoreHorizontal, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CoachGoalBadge } from "@/features/coach/components/CoachGoalBadge";
import { CoachStageBadge } from "@/features/coach/components/CoachStageBadge";
import { CoachStatGrid } from "@/features/coach/components/CoachStatGrid";
import { CoachUserActivityMeta } from "@/features/coach/components/CoachUserActivityMeta";
import { getCoachUserDisplayName } from "@/features/coach/utils";
import { CoachUserSummary } from "@/types/coach";

interface CoachUserSheetHeaderProps {
  currentUserId: number | undefined;
  isAdmin: boolean;
  canEditUser: boolean;
  canManageApiKeys: boolean;
  user: CoachUserSummary;
  onExport: () => void;
  onOpenApiKeys: () => void;
  onOpenImport: () => void;
  onEdit: () => void;
  onDeleteUser: () => void;
  onOpenStageChange: () => void;
  showFullPageLink?: boolean;
}

export function CoachUserSheetHeader({
  currentUserId,
  isAdmin,
  canEditUser,
  canManageApiKeys,
  user,
  onExport,
  onOpenApiKeys,
  onOpenImport,
  onEdit,
  onDeleteUser,
  onOpenStageChange,
  showFullPageLink = true,
}: CoachUserSheetHeaderProps) {
  return (
    <div className="border-b bg-muted/30 p-5 pr-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold leading-none tracking-tight">{getCoachUserDisplayName(user)}</h2>
            <Badge variant="secondary" className="capitalize">
              {user.role}
            </Badge>
          </div>
          <div className="space-y-1 text-sm text-muted-foreground">
            <span className="block text-sm">{user.email}</span>
            <span className="block">
              {user.groupNames.length > 0 ? user.groupNames.join(" • ") : "Aucune cohorte assignée"}
            </span>
            <CoachUserActivityMeta user={user} as="span" className="block" />
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <CoachStageBadge stage={user.beneficiaryStage} />
              <CoachGoalBadge
                goal={user.searchGoal}
                hasAcceptedStage={user.hasAcceptedStage}
                hasAcceptedJob={user.hasAcceptedJob}
              />
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {showFullPageLink ? (
            <Button asChild size="sm" variant="outline">
              <Link href={`/coach/participants/${user.id}`}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Fiche complète
              </Link>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            onClick={onExport}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          {(canManageApiKeys || canEditUser || isAdmin) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="sm" variant="outline">
                  <MoreHorizontal className="h-4 w-4" />
                  Actions
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {canManageApiKeys && (
                  <DropdownMenuItem onClick={onOpenApiKeys}>
                    <FileKey2 className="h-4 w-4" />
                    Clés API
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={onOpenImport}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Importer un suivi (CSV)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onOpenStageChange}>
                  <GitBranch className="h-4 w-4" />
                  Étape du parcours
                </DropdownMenuItem>
                {canEditUser && (
                  <DropdownMenuItem onClick={onEdit}>
                    <FilePenLine className="h-4 w-4" />
                    Éditer
                  </DropdownMenuItem>
                )}
                {isAdmin && (
                  <>
                    {canManageApiKeys || canEditUser ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={onDeleteUser}
                      disabled={user.id === currentUserId}
                    >
                      <Trash2 className="h-4 w-4" />
                      Supprimer
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="pt-2">
        <CoachStatGrid
          applicationCount={user.applicationCount}
          interviewCount={user.interviewCount}
          dueCount={user.dueCount}
          acceptedCount={user.acceptedCount}
          rejectedCount={user.rejectedCount}
        />
      </div>
    </div>
  );
}
