"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Brings the results list back into view when the page (or the sort/filters)
 * changes.
 *
 * On mobile the pagination sits at the bottom of a long list, so going to page 2
 * used to leave the reader at the bottom of a brand-new page. The jump only
 * happens when the list top is already above the viewport: clicking a page while
 * the results are visible never moves anything.
 */
export function useScrollToResults(
  ref: RefObject<HTMLElement | null>,
  resetKey: string
): void {
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const element = ref.current;
    if (!element || typeof window === "undefined") return;
    if (element.getBoundingClientRect().top >= 0) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    element.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [ref, resetKey]);
}
