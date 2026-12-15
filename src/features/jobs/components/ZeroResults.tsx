"use client";

import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SearchQuery } from "@/types/search";

interface ZeroResultsProps {
  query: SearchQuery;
  suggestions: string[];
  onSuggestion: (keyword: string) => void;
  onRelax: (patch: Partial<SearchQuery>) => void;
}

/** Actionable empty state: never leave the visitor with a dead end. */
export function ZeroResults({ query, suggestions, onSuggestion, onRelax }: ZeroResultsProps) {
  const hasLocations = query.locations.length > 0;
  const hasContracts = (query.contractTypes ?? []).length > 0;
  const hasMultipleKeywords = query.keywords.length > 1;

  return (
    <div className="flex flex-col items-center gap-4 rounded-[20px] border border-dashed border-border/70 bg-muted/20 px-5 py-10 text-center">
      <SearchX className="size-8 text-muted-foreground" aria-hidden />
      <div className="space-y-1">
        <p className="font-medium">Aucune offre ne correspond à ces critères.</p>
        <p className="text-sm text-muted-foreground">
          Essayez une orthographe proche ou retirez un filtre.
        </p>
      </div>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-2">
          <span className="w-full text-xs font-medium text-muted-foreground">
            Vouliez-vous dire :
          </span>
          {suggestions.map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-full"
              onClick={() => onSuggestion(suggestion)}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap justify-center gap-2">
        {hasLocations ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRelax({ locations: [] })}
          >
            Retirer le filtre lieu
          </Button>
        ) : null}
        {hasContracts ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRelax({ contractTypes: [] })}
          >
            Retirer le type de contrat
          </Button>
        ) : null}
        {hasMultipleKeywords ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRelax({ keywords: query.keywords.slice(0, -1) })}
          >
            Retirer le dernier mot-clé
          </Button>
        ) : null}
      </div>
    </div>
  );
}
