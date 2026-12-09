import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCaptureException = vi.fn<(...args: unknown[]) => undefined>();
const mockSetTag = vi.fn();
const mockSetUser = vi.fn();
const mockFlush = vi.fn<(...args: unknown[]) => Promise<boolean>>();

vi.mock("@sentry/nextjs", () => ({
  withScope: (callback: (scope: unknown) => void) =>
    callback({ setTag: mockSetTag, setUser: mockSetUser }),
  captureException: (...args: unknown[]) => mockCaptureException(...args),
  flush: (...args: unknown[]) => mockFlush(...args),
}));

const { mockRuntime, mockContext } = vi.hoisted(() => ({
  mockRuntime: {
    observability: {
      enabled: false,
      sentryDsn: "",
      environment: "test",
      release: "",
      tracesSampleRate: 0,
    },
  },
  mockContext: {
    value: { requestId: "req-1", userId: 42 } as {
      requestId?: string;
      userId?: number;
    },
  },
}));

vi.mock("@/config/runtime", () => ({ runtimeConfig: mockRuntime }));
vi.mock("@/lib/server/observability", () => ({
  getCurrentRequestContext: () => mockContext.value,
  getHashedUserId: (userId: number) => `hash-${userId}`,
}));

import { captureServerException } from "./sentry";

describe("captureServerException", () => {
  beforeEach(() => {
    mockRuntime.observability.enabled = false;
    mockContext.value = { requestId: "req-1", userId: 42 };
    mockCaptureException.mockReset();
    mockSetTag.mockReset();
    mockSetUser.mockReset();
    mockFlush.mockReset();
    mockFlush.mockResolvedValue(true);
  });

  it("does nothing when observability is disabled", async () => {
    await captureServerException(new Error("boom"), { category: "api" });

    expect(mockCaptureException).not.toHaveBeenCalled();
    expect(mockFlush).not.toHaveBeenCalled();
  });

  it("captures the error with hashed context when enabled", async () => {
    mockRuntime.observability.enabled = true;
    const error = new Error("boom");

    await captureServerException(error, {
      category: "api",
      action: "request_failed",
      route: "/api/account",
    });

    expect(mockCaptureException).toHaveBeenCalledWith(error);
    expect(mockSetTag).toHaveBeenCalledWith("category", "api");
    expect(mockSetTag).toHaveBeenCalledWith("action", "request_failed");
    expect(mockSetTag).toHaveBeenCalledWith("route", "/api/account");
    expect(mockSetTag).toHaveBeenCalledWith("requestId", "req-1");
    expect(mockSetUser).toHaveBeenCalledWith({ id: "hash-42" });
    expect(mockFlush).toHaveBeenCalled();
  });

  it("does not attach a user when the request has no actor", async () => {
    mockRuntime.observability.enabled = true;
    mockContext.value = { requestId: "req-2" };

    await captureServerException(new Error("boom"), { category: "worker" });

    expect(mockSetUser).not.toHaveBeenCalled();
  });
});
