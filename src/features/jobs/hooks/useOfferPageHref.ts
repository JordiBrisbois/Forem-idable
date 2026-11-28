"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";

/**
 * URL of the public page for an offer, remembering where the visitor came from.
 *
 * `from` is the current search URL (without the open-panel parameter) so the
 * public page can offer "Revenir à la recherche" with the filters intact instead
 * of a dead-end link.
 */
export function useOfferPageHref(offerId: string | null): string | null {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useMemo(() => {
    if (!offerId) return null;

    const params = new URLSearchParams(searchParams.toString());
    params.delete("offre");
    const query = params.toString();
    const from = query ? `${pathname}?${query}` : pathname;

    return `/offres/${offerId}?from=${encodeURIComponent(from)}`;
  }, [offerId, pathname, searchParams]);
}
