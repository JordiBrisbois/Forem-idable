import { describe, expect, it } from "vitest";
import {
  FOOTER_NAV_ITEMS,
  getSidebarNavItems,
  isSidebarItemActive,
  isSidebarSubItemActive,
  isSidebarSubItemVisible,
} from "@/components/app-shell.config";

describe("app shell config", () => {
  it("adds role-specific navigation entries for coach and admin roles", () => {
    expect(getSidebarNavItems("user").map((item) => item.url)).toEqual([
      "/",
      "/stats",
      "/account",
      "/about",
    ]);

    expect(getSidebarNavItems("coach", true).map((item) => item.url)).toEqual([
      "/coach",
      "/",
      "/stats",
      "/applications",
      "/scout",
      "/account",
      "/about",
    ]);

    expect(getSidebarNavItems("admin", true).map((item) => item.url)).toEqual([
      "/admin",
      "/coach",
      "/",
      "/stats",
      "/applications",
      "/scout",
      "/account",
      "/about",
    ]);
  });

  it("marks only exact pathname matches as active and reveals coach subnav on the coach page", () => {
    const coachItem = getSidebarNavItems("coach")[0];

    expect(isSidebarItemActive("/applications", "/applications")).toBe(true);
    expect(isSidebarItemActive("/applications", "/account")).toBe(false);
    expect(isSidebarSubItemVisible("/coach", coachItem)).toBe(true);
    expect(isSidebarSubItemVisible("/applications", coachItem)).toBe(false);
  });

  it("links coach subnav to the section query, not stale anchors", () => {
    const coachItem = getSidebarNavItems("coach")[0];

    expect(coachItem.children?.map((child) => child.url)).toEqual([
      "/coach",
      "/coach?section=participants",
      "/coach?section=cohorts",
      "/coach?section=messages",
      "/coach?section=calendar",
      "/coach?section=exports",
    ]);
  });

  it("links admin subnav to the section query, not stale anchors", () => {
    // Anchors never worked: Next.js pushState does not fire hashchange, so the
    // admin page (which derives its section from the URL) never saw the click.
    const adminItem = getSidebarNavItems("admin")[0];

    expect(adminItem.children?.map((child) => child.url)).toEqual([
      "/admin",
      "/admin?section=coaching",
      "/admin?section=utilisateurs",
      "/admin?section=cohortes",
      "/admin?section=ia",
      "/admin?section=recherches",
      "/admin?section=coachs",
      "/admin?section=cles-api",
      "/admin?section=suppression-comptes",
      "/admin?section=conformite",
      "/admin?section=audit",
      "/admin/stats",
    ]);
    expect(adminItem.children?.some((child) => child.url.includes("#"))).toBe(false);
  });

  it("highlights the admin subnav item matching the current section query", () => {
    expect(isSidebarSubItemActive("/admin", "", "/admin?section=audit", "section=audit")).toBe(
      true,
    );
    expect(
      isSidebarSubItemActive("/admin", "", "/admin?section=audit", "section=utilisateurs"),
    ).toBe(false);
    expect(isSidebarSubItemActive("/admin", "", "/admin", "")).toBe(true);
  });

  it("highlights the subnav item matching the current section query", () => {
    expect(isSidebarSubItemActive("/coach", "", "/coach", "")).toBe(true);
    expect(isSidebarSubItemActive("/coach", "", "/coach", "section=cohorts")).toBe(false);
    expect(isSidebarSubItemActive("/coach", "", "/coach?section=cohorts", "section=cohorts")).toBe(
      true,
    );
    expect(
      isSidebarSubItemActive("/coach", "", "/coach?section=cohorts", "section=participants"),
    ).toBe(false);
    expect(isSidebarSubItemActive("/coach", "", "/coach?section=cohorts", "")).toBe(false);
    expect(isSidebarSubItemActive("/admin", "", "/coach?section=cohorts", "section=cohorts")).toBe(
      false,
    );
  });

  it("exposes the privacy footer entry", () => {
    expect(FOOTER_NAV_ITEMS.map((item) => item.url)).toEqual(["/privacy"]);
  });
});
