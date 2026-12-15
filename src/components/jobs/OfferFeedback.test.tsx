import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { OfferFeedback } from "./OfferFeedback";

describe("OfferFeedback", () => {
  it("posts the verdict and marks the button as pressed", async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<OfferFeedback offerId="42" />);

    fireEvent.click(screen.getByRole("button", { name: "Offre pertinente" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/offers/feedback",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ offerId: "42", verdict: "relevant" }),
        }),
      );
      expect(screen.getByRole("button", { name: "Offre pertinente" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  it("asks a guest to sign in instead of posting", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const onRequireAuth = vi.fn();

    render(<OfferFeedback offerId="42" isAuthenticated={false} onRequireAuth={onRequireAuth} />);
    fireEvent.click(screen.getByRole("button", { name: "Offre pertinente" }));

    expect(onRequireAuth).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not mark the vote on a server error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 503 })),
    );

    render(<OfferFeedback offerId="42" />);
    fireEvent.click(screen.getByRole("button", { name: "Offre non pertinente" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Offre non pertinente" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });
});
