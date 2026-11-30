"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RelatedConcept {
  id: string;
  label: string;
  trigger: string;
  overlap: number;
}

interface RelatedSearchesProps {
  keywords: string[];
  disabled?: boolean;
  onAdd: (keyword: string) => void;
}

/**
 * Sibling searches for the current keywords, e.g. informatique → data, réseau,
 * cybersécurité. Clicking one runs a new search with that keyword added.
 */
export function RelatedSearches({ keywords, disabled, onAdd }: RelatedSearchesProps) {
  const [related, setRelated] = useState<RelatedConcept[]>([]);
  const key = keywords.join("|");

  useEffect(() => {
    if (keywords.length === 0) return;

    let active = true;
    const controller = new AbortController();

    void fetch("/api/offers/related", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keywords }),
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { related?: RelatedConcept[] } | null) => {
        if (active) setRelated(Array.isArray(payload?.related) ? payload.related : []);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      controller.abort();
    };
    // `key` is the stable representation of the keyword array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (keywords.length === 0) return null;

  const existing = new Set(keywords.map((keyword) => keyword.toLowerCase()));
  const suggestions = related.filter(
    (concept) => !existing.has(concept.trigger.toLowerCase())
  );

  if (suggestions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Recherches associées">
      <span className="text-xs font-medium text-muted-foreground">Élargir :</span>
      {suggestions.map((concept) => (
        <Button
          key={concept.id}
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 rounded-full px-2.5 text-xs"
          disabled={disabled}
          onClick={() => onAdd(concept.trigger)}
        >
          <Plus className="size-3" aria-hidden />
          {concept.label}
        </Button>
      ))}
    </div>
  );
}
