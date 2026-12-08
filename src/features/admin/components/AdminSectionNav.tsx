"use client";

import {
  BookLock,
  FileWarning,
  History,
  KeyRound,
  LayoutDashboard,
  Search,
  Sparkles,
  UserCog,
  Users,
  UsersRound,
} from "lucide-react";

export type AdminSectionId =
  | "overview"
  | "coaching"
  | "utilisateurs"
  | "cohortes"
  | "coachs"
  | "ia"
  | "recherches"
  | "cles-api"
  | "suppression-comptes"
  | "conformite"
  | "audit";

export const ADMIN_SECTIONS: Array<{
  id: AdminSectionId;
  label: string;
  icon: typeof Users;
}> = [
  { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "coaching", label: "Coaching", icon: UserCog },
  { id: "utilisateurs", label: "Utilisateurs", icon: UsersRound },
  { id: "cohortes", label: "Cohortes", icon: Users },
  { id: "coachs", label: "Coachs", icon: UserCog },
  { id: "ia", label: "IA", icon: Sparkles },
  { id: "recherches", label: "Recherches", icon: Search },
  { id: "cles-api", label: "Clés API", icon: KeyRound },
  { id: "suppression-comptes", label: "Suppressions", icon: FileWarning },
  { id: "conformite", label: "Conformité", icon: BookLock },
  { id: "audit", label: "Audit", icon: History },
];

export function AdminSectionNav({
  section,
  onChange,
}: {
  section: AdminSectionId;
  onChange: (section: AdminSectionId) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Sections d'administration"
      className="flex w-full flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      {ADMIN_SECTIONS.map((item) => {
        const Icon = item.icon;
        const active = item.id === section;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-active={active}
            onClick={() => onChange(item.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-[active=true]:bg-background data-[active=true]:text-foreground data-[active=true]:shadow-sm"
          >
            <Icon className="size-4" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
