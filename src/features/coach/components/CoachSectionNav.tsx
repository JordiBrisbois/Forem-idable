"use client";

import {
  CalendarDays,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  Download,
  Users,
} from "lucide-react";

export type CoachSectionId =
  | "overview"
  | "participants"
  | "cohorts"
  | "messages"
  | "calendar"
  | "exports";

export const COACH_SECTIONS: Array<{
  id: CoachSectionId;
  label: string;
  icon: typeof Users;
}> = [
  { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "participants", label: "Participants", icon: Users },
  { id: "cohorts", label: "Cohortes", icon: FolderKanban },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "calendar", label: "Calendrier", icon: CalendarDays },
  { id: "exports", label: "Exports", icon: Download },
];

export function CoachSectionNav({
  section,
  onChange,
  labels,
}: {
  section: CoachSectionId;
  onChange: (section: CoachSectionId) => void;
  labels?: Partial<Record<CoachSectionId, string>>;
}) {
  return (
    <div
      role="tablist"
      aria-label="Sections de l'espace coaching"
      className="flex w-full flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      {COACH_SECTIONS.map((item) => {
        const Icon = item.icon;
        const active = section === item.id;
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
            {labels?.[item.id] ?? item.label}
          </button>
        );
      })}
    </div>
  );
}
