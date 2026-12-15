import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RefObject } from "react";
import { useScrollToResults } from "./useScrollToResults";

function elementAt(top: number) {
  return {
    getBoundingClientRect: () => ({ top }),
    scrollIntoView: vi.fn(),
  } as unknown as HTMLElement;
}

function refTo(element: HTMLElement | null): RefObject<HTMLElement | null> {
  return { current: element };
}

describe("useScrollToResults", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not move anything on the first render", () => {
    const element = elementAt(-400);
    const ref = refTo(element);

    renderHook(({ key }) => useScrollToResults(ref, key), {
      initialProps: { key: "page-1" },
    });

    expect(element.scrollIntoView).not.toHaveBeenCalled();
  });

  it("scrolls to the list when it is above the viewport", () => {
    const element = elementAt(-400);
    const ref = refTo(element);
    const { rerender } = renderHook(({ key }) => useScrollToResults(ref, key), {
      initialProps: { key: "page-1" },
    });

    rerender({ key: "page-2" });

    expect(element.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  it("stays put when the list is already visible", () => {
    const element = elementAt(120);
    const ref = refTo(element);
    const { rerender } = renderHook(({ key }) => useScrollToResults(ref, key), {
      initialProps: { key: "page-1" },
    });

    rerender({ key: "page-2" });

    expect(element.scrollIntoView).not.toHaveBeenCalled();
  });

  it("honours prefers-reduced-motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    const element = elementAt(-400);
    const ref = refTo(element);
    const { rerender } = renderHook(({ key }) => useScrollToResults(ref, key), {
      initialProps: { key: "page-1" },
    });

    rerender({ key: "page-2" });

    expect(element.scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
  });
});
