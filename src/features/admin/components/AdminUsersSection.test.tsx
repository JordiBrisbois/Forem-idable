import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminUsersSection } from "./AdminUsersSection";
import type { CoachUserSummary } from "@/types/coach";

const users: CoachUserSummary[] = [
  {
    id: 1,
    email: "camille@example.com",
    firstName: "Camille",
    lastName: "Rousseau",
    role: "user",
    searchGoal: "job",
    beneficiaryStage: "internship_search",
    groupIds: [1],
    groupNames: ["Promo 2026"],
    applicationCount: 3,
    interviewCount: 1,
    dueCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
    inProgressCount: 2,
    latestActivityAt: null,
    lastSeenAt: "2026-12-05T10:00:00.000Z",
    lastCoachActionAt: null,
    hasAcceptedStage: false,
    hasAcceptedJob: false,
    applications: [],
  },
  {
    id: 2,
    email: "coach@example.com",
    firstName: "Ada",
    lastName: "Coach",
    role: "coach",
    searchGoal: "job",
    beneficiaryStage: "internship_search",
    groupIds: [],
    groupNames: [],
    applicationCount: 0,
    interviewCount: 0,
    dueCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
    inProgressCount: 0,
    latestActivityAt: null,
    lastSeenAt: null,
    lastCoachActionAt: null,
    hasAcceptedStage: false,
    hasAcceptedJob: false,
    applications: [],
  },
];

const actions = {
  isLoading: false,
  currentUserId: 99,
  onRefresh: vi.fn(),
  onPromoteCoach: vi.fn(async () => true),
  onDemoteCoach: vi.fn(async () => true),
  onUpdateUser: vi.fn(async () => true),
  onDeleteUser: vi.fn(async () => true),
  onSetPlan: vi.fn(async () => true),
  onCreateUser: vi.fn(async () => null),
};

describe("AdminUsersSection", () => {
  it("lists users with role and group and filters by search", () => {
    render(<AdminUsersSection users={users} {...actions} />);

    expect(screen.getByText("Utilisateurs")).toBeVisible();
    expect(screen.getByText("Camille Rousseau")).toBeVisible();
    expect(screen.getByText("Bénéficiaire")).toBeVisible();
    expect(screen.getAllByText("Standard").length).toBeGreaterThan(0);
    expect(screen.getByText("Promo 2026")).toBeVisible();
    expect(screen.getByText("Ada Coach")).toBeVisible();

    fireEvent.change(screen.getByLabelText("Rechercher un utilisateur"), {
      target: { value: "coach" },
    });

    expect(screen.queryByText("Camille Rousseau")).not.toBeInTheDocument();
    expect(screen.getByText("Ada Coach")).toBeVisible();
  });

  it("opens the create beneficiary dialog", () => {
    render(<AdminUsersSection users={users} {...actions} />);

    fireEvent.click(screen.getByRole("button", { name: "Créer un bénéficiaire" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
