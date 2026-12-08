import {
  BarChart3,
  Briefcase,
  CircleHelp,
  MapPin,
  Send,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { UserRole } from "@/types/auth";
import { runtimeConfig } from "@/config/runtime";
import { isAdmin, isCoach } from "@/lib/authz";

export interface AppSidebarNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  accent?: boolean;
  children?: Array<{
    title: string;
    url: string;
  }>;
}

const BASE_NAV_ITEMS: AppSidebarNavItem[] = [
  { title: "Recherche", url: "/", icon: Briefcase },
  { title: "Statistiques", url: "/stats", icon: BarChart3 },
  { title: "Candidatures", url: "/applications", icon: Send },
  { title: "Scout", url: "/scout", icon: MapPin },
  { title: "Mon compte", url: "/account", icon: UserRound },
  { title: "À propos", url: "/about", icon: CircleHelp },
];

const COACH_NAV_ITEM: AppSidebarNavItem = {
  title: "Suivi bénéficiaires",
  url: "/coach",
  icon: Users,
  accent: true,
  children: [
    { title: "À traiter", url: "/coach#a-traiter" },
    { title: "Activité récente", url: "/coach#activite-recente" },
    { title: "Classes", url: "/coach#classes" },
  ],
};

const ADMIN_NAV_ITEM: AppSidebarNavItem = {
  title: "Administration",
  url: "/admin",
  icon: ShieldCheck,
  accent: true,
  children: [
    { title: "Vue d'ensemble", url: "/admin#overview" },
    { title: "Coaching", url: "/admin#coaching" },
    { title: "Utilisateurs", url: "/admin#utilisateurs" },
    { title: "Groupes", url: "/admin#classes" },
    { title: "IA", url: "/admin#ia" },
    { title: "Recherches", url: "/admin#recherches" },
    { title: "Coachs", url: "/admin#coachs" },
    { title: "Clés API", url: "/admin#cles-api" },
    { title: "Suppressions", url: "/admin#suppression-comptes" },
    { title: "Conformité", url: "/admin#conformite" },
    { title: "Audit", url: "/admin#audit" },
    { title: "Qualité des données", url: "/admin/stats" },
  ],
};

export const FOOTER_NAV_ITEMS: AppSidebarNavItem[] = [
  { title: "Confidentialité", url: "/privacy", icon: ShieldCheck },
];

export function getSidebarNavItems(role?: UserRole, isAuthenticated?: boolean): AppSidebarNavItem[] {
  let items = [...BASE_NAV_ITEMS];

  if (!runtimeConfig.features.jobSearch) {
    items = items.filter(
      (item) => item.url !== "/" && item.url !== "/scout" && item.url !== "/stats"
    );
  }

  if (!isAuthenticated) {
    // A visitor has no applications, no scout and no account workspace yet.
    items = items.filter(
      (item) => item.url !== "/scout" && item.url !== "/applications"
    );
  }

  if (isAdmin(role)) {
    return [ADMIN_NAV_ITEM, COACH_NAV_ITEM, ...items];
  }

  if (isCoach(role)) {
    return [COACH_NAV_ITEM, ...items];
  }

  return items;
}

export function isSidebarItemActive(pathname: string, itemUrl: string) {
  return pathname === itemUrl;
}

export function isSidebarSubItemVisible(pathname: string, item: AppSidebarNavItem) {
  return pathname === item.url && Boolean(item.children?.length);
}

export function isSidebarSubItemActive(pathname: string, hash: string, itemUrl: string) {
  const [itemPath, itemAnchor] = itemUrl.split("#");

  if (pathname !== itemPath) {
    return false;
  }

  if (!itemAnchor) {
    return true;
  }

  return hash === `#${itemAnchor}`;
}
