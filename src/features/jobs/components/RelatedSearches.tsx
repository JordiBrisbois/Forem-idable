"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { post } from "@/lib/api/client";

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
    if (!key) return;

    let active = true;
    const controller = new AbortController();
    const keywordList = key.split("|");

    void post<{ related?: RelatedConcept[] }>(
      "/api/offers/related",
      { keywords: keywordList },
      { signal: controller.signal },
    )
      .then(({ data }) => {
        if (active) setRelated(Array.isArray(data.related) ? data.related : []);
      })
      .catch(() => {
        if (active) setRelated([]);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [key]);

  if (keywords.length === 0) return null;

  const existing = new Set(keywords.map((keyword) => keyword.toLowerCase()));
  const suggestions = related.filter((concept) => !existing.has(concept.trigger.toLowerCase()));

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
