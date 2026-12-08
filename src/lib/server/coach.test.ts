import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachCapableUser } from "@/lib/server/coachGroups";

const { mockQuery } = vi.hoisted(() => ({ mockQuery: vi.fn() }));

vi.mock("@/lib/server/db", () => ({
  db: { query: mockQuery },
  ensureDatabase: vi.fn(),
}));

import {
  buildScopedUsersQuery,
  loadScopedUsers,
} from "@/lib/server/coach";

const coach: CoachCapableUser = {
  id: 7,
  email: "coach@example.com",
  firstName: "Camille",
  lastName: "Rousseau",
  role: "coach",
};

const admin: CoachCapableUser = { ...coach, id: 1, role: "admin" };

function scopedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 21,
    email: "alice@example.com",
    first_name: "Alice",
    last_name: "Durand",
    role: "user",
    ai_plan: "standard",
    search_goal: "job",
    beneficiary_stage: "job_search",
    last_seen_at: null,
    last_coach_action_at: null,
    group_ids: [5],
    group_names: ["Promo A"],
    total_count: "1",
    ...overrides,
  };
}

describe("buildScopedUsersQuery", () => {
  it("scopes a coach to their managed groups in SQL, with no in-memory filter", () => {
    const { text, values } = buildScopedUsersQuery(coach, {});

    expect(text).toContain("WITH visible_groups AS");
    expect(text).toContain("coach_group_coaches");
    expect(text).toContain("LEFT JOIN memberships");
    // Visibility is a SQL predicate, not a post-filter.
    expect(text).toContain("memberships.user_id IS NOT NULL");
    // The viewer id and admin flag are bound as parameters, never interpolated.
    expect(values[0]).toBe(false);
    expect(values[1]).toBe(coach.id);
  });

  it("lets an admin see every group via the admin flag parameter", () => {
    const { values } = buildScopedUsersQuery(admin, {});
    expect(values[0]).toBe(true);
  });

  it("pushes group and user filters into the WHERE clause", () => {
    const { text, values } = buildScopedUsersQuery(coach, { groupId: 5, userId: 21 });

    expect(text).toContain("= ANY(memberships.group_ids)");
    expect(text).toContain("users.id = $");
    expect(values).toContain(5);
    expect(values).toContain(21);
  });

  it("paginates with bound LIMIT/OFFSET parameters", () => {
    const { text, values } = buildScopedUsersQuery(coach, { limit: 25, offset: 50 });

    expect(text).toContain("LIMIT $");
    expect(text).toContain("OFFSET $");
    expect(values).toContain(25);
    expect(values).toContain(50);
  });

  it("clamps the page size to the maximum", () => {
    const { values } = buildScopedUsersQuery(coach, { limit: 10_000 });
    expect(values).toContain(500);
  });

  it("escapes LIKE wildcards in the search term", () => {
    const { text, values } = buildScopedUsersQuery(coach, { search: "50%_off" });
    expect(text).toContain("ILIKE");
    expect(values).toContain("%50\\%\\_off%");
  });

  it("does not paginate when no limit is given", () => {
    const { text } = buildScopedUsersQuery(coach, {});
    expect(text).not.toContain("LIMIT");
  });
});

describe("loadScopedUsers", () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it("returns the rows and the window total from a single query", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [scopedRow({ total_count: "42" }), scopedRow({ id: 22, total_count: "42" })],
    });

    const result = await loadScopedUsers(coach, { limit: 2 });

    expect(result.total).toBe(42);
    expect(result.rows).toHaveLength(2);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  it("falls back to a count query when an out-of-range offset returns no rows", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ count: "7" }] });

    const result = await loadScopedUsers(coach, { limit: 10, offset: 500 });

    expect(result.total).toBe(7);
    expect(result.rows).toHaveLength(0);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });
});
