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
    { title: "Vue d'ensemble", url: "/coach" },
    { title: "Participants", url: "/coach?section=participants" },
    { title: "Cohortes", url: "/coach?section=cohorts" },
    { title: "Messages", url: "/coach?section=messages" },
    { title: "Calendrier", url: "/coach?section=calendar" },
    { title: "Exports", url: "/coach?section=exports" },
  ],
};

const ADMIN_NAV_ITEM: AppSidebarNavItem = {
  title: "Administration",
  url: "/admin",
  icon: ShieldCheck,
  accent: true,
  children: [
    { title: "Vue d'ensemble", url: "/admin" },
    { title: "Coaching", url: "/admin?section=coaching" },
    { title: "Utilisateurs", url: "/admin?section=utilisateurs" },
    { title: "Cohortes", url: "/admin?section=cohortes" },
    { title: "IA", url: "/admin?section=ia" },
    { title: "Recherches", url: "/admin?section=recherches" },
    { title: "Coachs", url: "/admin?section=coachs" },
    { title: "Clés API", url: "/admin?section=cles-api" },
    { title: "Suppressions", url: "/admin?section=suppression-comptes" },
    { title: "Conformité", url: "/admin?section=conformite" },
    { title: "Audit", url: "/admin?section=audit" },
    { title: "Qualité des données", url: "/admin/stats" },
  ],
};

export const FOOTER_NAV_ITEMS: AppSidebarNavItem[] = [
  { title: "Confidentialité", url: "/privacy", icon: ShieldCheck },
];

/**
 * Navigation shown to visitors without a session, in the public header.
 *
 * The sidebar is not rendered for them: it would show account and workspace
 * entries the middleware bounces back home. Only the public surfaces remain,
 * plus the footer links that live in the sidebar for signed-in users.
 */
export function getPublicNavItems(): AppSidebarNavItem[] {
  return [
    ...getSidebarNavItems(undefined, false).filter((item) => item.url !== "/account"),
    ...FOOTER_NAV_ITEMS,
  ];
}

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
  return pathname === parseNavUrl(item.url).path && Boolean(item.children?.length);
}

function parseNavUrl(url: string) {
  const [pathAndQuery, itemAnchor = ""] = url.split("#");
  const [itemPath, query = ""] = pathAndQuery.split("?");

  return { path: itemPath, params: new URLSearchParams(query), anchor: itemAnchor };
}

export function isSidebarSubItemActive(
  pathname: string,
  hash: string,
  itemUrl: string,
  search = ""
) {
  const item = parseNavUrl(itemUrl);

  if (pathname !== item.path) {
    return false;
  }

  const current = new URLSearchParams(search);

  // The item is active only when its declared query matches the URL exactly:
  // a sibling section is selected as soon as one of its keys differs.
  for (const [key, value] of item.params) {
    if (current.get(key) !== value) {
      return false;
    }
  }

  for (const key of current.keys()) {
    if (!item.params.has(key)) {
      return false;
    }
  }

  const currentAnchor = hash.replace(/^#/, "");
  return item.anchor ? currentAnchor === item.anchor : currentAnchor === "";
}
