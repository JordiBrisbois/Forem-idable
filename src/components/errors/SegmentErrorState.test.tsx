import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SegmentErrorState } from "./SegmentErrorState";

const mockCaptureClientException = vi.fn();

vi.mock("@/lib/client/observability", () => ({
  captureClientException: (...args: unknown[]) => mockCaptureClientException(...args),
}));

describe("SegmentErrorState observability", () => {
  beforeEach(() => {
    mockCaptureClientException.mockReset();
  });

  it("captures the boundary error once with its digest", async () => {
    const error = Object.assign(new Error("boom"), { digest: "digest-1" });

    render(
      <SegmentErrorState
        error={error}
        reset={vi.fn()}
        title="Titre"
        description="Description"
      />
    );

    await waitFor(() =>
      expect(mockCaptureClientException).toHaveBeenCalledWith(error, {
        boundary: "segment",
        digest: "digest-1",
      })
    );
  });

  it("does not capture when no error is provided", async () => {
    render(
      <SegmentErrorState reset={vi.fn()} title="Titre" description="Description" />
    );

    await waitFor(() => expect(mockCaptureClientException).not.toHaveBeenCalled());
  });
});
