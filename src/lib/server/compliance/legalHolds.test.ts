import { beforeEach, describe, expect, it, vi } from "vitest";

const { chain, mockOrm } = vi.hoisted(() => {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  chain.orderBy.mockReturnValue(chain);
  return {
    chain,
    mockOrm: { select: vi.fn(() => chain) },
  };
});

vi.mock("@/lib/server/db", () => ({
  ensureDatabase: vi.fn(),
  orm: mockOrm,
}));
vi.mock("@/lib/server/auditLog", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/lib/server/realtimePublishers", () => ({
  notifyAdminResourceChanged: vi.fn(),
}));

import { ConflictError } from "@/lib/server/errors";
import { assertNoActiveUserLegalHold, getActiveLegalHold } from "./legalHolds";

describe("legal holds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chain.from.mockReturnValue(chain);
    chain.where.mockReturnValue(chain);
    chain.orderBy.mockReturnValue(chain);
    chain.limit.mockResolvedValue([]);
  });

  it("returns null when no active hold exists", async () => {
    await expect(getActiveLegalHold("user", 42)).resolves.toBeNull();
    await expect(assertNoActiveUserLegalHold(42)).resolves.toBeUndefined();
  });

  it("maps an active hold and blocks deletion with a typed conflict", async () => {
    const row = {
      id: 3,
      target_type: "user",
      target_id: 42,
      reason: "litigation",
      created_at: "2026-01-01T00:00:00.000Z",
      released_at: null,
    };
    chain.limit.mockResolvedValueOnce([row]).mockResolvedValueOnce([row]);

    await expect(getActiveLegalHold("user", 42)).resolves.toMatchObject({
      id: 3,
      targetType: "user",
      targetId: 42,
      reason: "litigation",
    });
    await expect(assertNoActiveUserLegalHold(42)).rejects.toBeInstanceOf(ConflictError);
  });
});
