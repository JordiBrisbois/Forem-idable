import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExternalApiActor } from "@/types/externalApi";

const { mockQuery } = vi.hoisted(() => ({ mockQuery: vi.fn() }));

vi.mock("@/lib/server/db", () => ({
  db: { query: mockQuery },
  ensureDatabase: vi.fn(),
}));

import { loadScopedUserIdentity } from "@/lib/server/externalApi/applications";

const coach: ExternalApiActor = {
  id: 7,
  email: "coach@example.com",
  firstName: "Camille",
  lastName: "Rousseau",
  role: "coach",
};

const admin: ExternalApiActor = { ...coach, id: 1, role: "admin" };

const userRow = {
  id: 21,
  email: "alice@example.com",
  first_name: "Alice",
  last_name: "Durand",
  role: "user",
};

describe("loadScopedUserIdentity", () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it("queries a single user by id, then only the actor's visible groups", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [userRow] })
      .mockResolvedValueOnce({ rows: [{ id: 5, name: "Promo A" }] });

    const identity = await loadScopedUserIdentity(coach, 21);

    expect(identity).toMatchObject({
      id: 21,
      email: "alice@example.com",
      groupIds: [5],
      groupNames: ["Promo A"],
    });
    // First query targets exactly one user.
    expect(mockQuery.mock.calls[0][0]).toContain("WHERE id = $1");
    expect(mockQuery.mock.calls[0][1]).toEqual([21]);
    // Second query restricts to the coach's managed groups.
    expect(mockQuery.mock.calls[1][0]).toContain("coach_group_coaches");
  });

  it("returns null when the user does not exist", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });

    await expect(loadScopedUserIdentity(coach, 999)).resolves.toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  it("returns null when a coach shares no group with the user", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [userRow] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(loadScopedUserIdentity(coach, 21)).resolves.toBeNull();
  });

  it("lets an admin resolve a user without shared groups", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [userRow] }).mockResolvedValueOnce({ rows: [] });

    const identity = await loadScopedUserIdentity(admin, 21);
    expect(identity).not.toBeNull();
    expect(identity?.groupIds).toEqual([]);
  });
});
