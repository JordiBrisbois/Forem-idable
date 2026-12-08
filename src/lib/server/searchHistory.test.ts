import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchHistoryEntry } from "@/features/jobs/types/searchHistory";

const state = vi.hoisted(() => ({
  poolQuery: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  ensureDatabase: vi.fn(async () => undefined),
  db: {
    query: state.poolQuery,
    connect: state.connect,
  },
}));

import { addSearchHistoryEntryForUser } from "@/lib/server/searchHistory";

const entry: SearchHistoryEntry = {
  id: "entry-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  state: { keywords: ["dev"], locations: [], booleanMode: "AND", goal: "job" },
};

describe("search history persistence", () => {
  beforeEach(() => {
    state.poolQuery.mockReset();
    state.connect.mockReset();
    state.clientQuery.mockReset();
    state.release.mockReset();

    state.poolQuery.mockResolvedValue({ rows: [] });
    state.connect.mockResolvedValue({
      query: state.clientQuery,
      release: state.release,
    });
  });

  it("runs the transaction on a dedicated client", async () => {
    state.clientQuery.mockResolvedValue({ rowCount: 0, rows: [] });

    await addSearchHistoryEntryForUser(1, entry);

    const statements = state.clientQuery.mock.calls.map(([sql]) => sql);
    expect(statements).toContain("BEGIN");
    expect(statements).toContain("COMMIT");
    expect(state.poolQuery).not.toHaveBeenCalledWith("BEGIN");
    expect(state.release).toHaveBeenCalledTimes(1);
  });

  it("rolls back and releases the client when a write fails", async () => {
    state.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.startsWith("INSERT")) {
        throw new Error("insert failed");
      }
      return { rowCount: 0, rows: [] };
    });

    await expect(addSearchHistoryEntryForUser(1, entry)).rejects.toThrow("insert failed");

    const statements = state.clientQuery.mock.calls.map(([sql]) => sql);
    expect(statements).toContain("ROLLBACK");
    expect(statements).not.toContain("COMMIT");
    expect(state.release).toHaveBeenCalledTimes(1);
  });
});
