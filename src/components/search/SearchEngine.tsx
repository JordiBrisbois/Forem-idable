"use client";

import { useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LocationAutocomplete } from "./LocationAutocomplete";
import { KeywordComposer, BooleanModeToggle } from "./KeywordComposer";
import { SearchHints } from "./SearchHints";
import { useKeywordParser } from "./useKeywordParser";
import { runtimeConfig } from "@/config/runtime";
import { LocationEntry } from "@/services/location/locationCache";
import { BooleanMode, SearchQuery } from "@/types/search";
import { FeaturedSearch } from "@/types/featuredSearch";
import { SearchGoal } from "@/types/preferences";
import { type ContractType } from "@/lib/contractType";
import { useContractTypeOptions } from "@/features/jobs/hooks/useContractTypeOptions";
import { parseNaturalQuery } from "@/features/jobs/utils/naturalQuery";

export type SearchState = SearchQuery;

interface SearchEngineProps {
  onSearch: (state: SearchState) => void;
  initialState?: Partial<SearchState>;
  featuredSearches?: FeaturedSearch[];
  onRunFeaturedSearch?: (item: FeaturedSearch) => void;
  historyCount?: number;
  onOpenHistory?: () => void;
}

export function SearchEngine({
  onSearch,
  initialState,
  featuredSearches = [],
  onRunFeaturedSearch,
  historyCount = 0,
  onOpenHistory,
}: SearchEngineProps) {
  const {
    keywords,
    inputValue,
    handleInputValueChange,
    handleKeyDown,
    addKeyword,
    removeKeyword,
    flushPendingInput,
    setKeywords,
  } = useKeywordParser(initialState?.keywords);

  const [selectedLocations, setSelectedLocations] = useState<LocationEntry[]>(
    initialState?.locations || []
  );
  const [booleanMode, setBooleanMode] = useState<BooleanMode>(
    initialState?.booleanMode || "OR"
  );

  // The objective is kept in the query (URL, history, coaching) but no longer
  // hard-filters the search, and it does not pre-select anything: contract
  // filters start empty ("all contracts") and are driven by the available data.
  const goal: SearchGoal = initialState?.goal ?? runtimeConfig.defaults.searchGoal;
  const [contractTypes, setContractTypes] = useState<ContractType[]>(
    initialState?.contractTypes ?? []
  );
  const contractTypeOptions = useContractTypeOptions();
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedLocationsLabel =
    selectedLocations.length > 0
      ? `${selectedLocations.length} lieu${selectedLocations.length > 1 ? "x" : ""}`
      : null;

  const triggerSearch = () => {
    const parsed = parseNaturalQuery(flushPendingInput());
    const locations = [...selectedLocations];
    for (const location of parsed.locations) {
      if (!locations.some((entry) => entry.id === location.id)) locations.push(location);
    }
    const contracts = Array.from(new Set([...contractTypes, ...parsed.contractTypes]));

    setKeywords(parsed.keywords);
    setSelectedLocations(locations);
    setContractTypes(contracts);

    onSearch({
      keywords: parsed.keywords,
      locations,
      booleanMode,
      goal,
      contractTypes: contracts,
    });
  };

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-border/50 bg-card p-4 shadow-sm transition-all hover:shadow-md lg:p-6">
      <div className="grid w-full gap-3 lg:grid-cols-[minmax(0,1fr)_240px_auto] lg:items-center">
        <KeywordComposer
          keywords={keywords}
          inputValue={inputValue}
          inputRef={inputRef}
          historyCount={historyCount}
          onInputValueChange={handleInputValueChange}
          onInputKeyDown={handleKeyDown}
          onInputBlur={() => {
            if (inputValue.trim()) {
              addKeyword(inputValue);
            }
          }}
          onRemoveKeyword={removeKeyword}
          onOpenHistory={onOpenHistory}
        />

        <div className="w-full shrink-0">
          <LocationAutocomplete values={selectedLocations} onChange={setSelectedLocations} />
        </div>

        <Button
          onClick={triggerSearch}
          className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-primary-foreground shadow-sm hover:bg-primary/90 lg:w-auto"
        >
          <Search className="h-5 w-5 shrink-0" />
          <span>Rechercher</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Type de contrat</span>
          <ToggleGroup
            type="multiple"
            variant="outline"
            size="sm"
            value={contractTypes}
            onValueChange={(value) => setContractTypes(value as ContractType[])}
            spacing={2}
            className="flex-wrap"
          >
            {contractTypeOptions.map((option) => (
              <ToggleGroupItem key={option.type} value={option.type} className="px-3">
                {option.label}
                {typeof option.count === "number" && option.count > 0
                  ? ` (${option.count})`
                  : ""}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {contractTypes.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setContractTypes([])}
            >
              Réinitialiser
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <BooleanModeToggle
            booleanMode={booleanMode}
            onToggle={() => setBooleanMode((prev) => (prev === "OR" ? "AND" : "OR"))}
          />
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">OU</span> = au moins un mot-clé ·{" "}
            <span className="font-medium text-foreground">ET</span> = tous les mots-clés ·
            aucun type coché = tous les contrats
          </p>
        </div>
      </div>

      <SearchHints
        selectedLocationsLabel={selectedLocationsLabel}
        featuredSearches={featuredSearches}
        onRunFeaturedSearch={onRunFeaturedSearch}
      />
    </div>
  );
}

