"use client";

import { useRef } from "react";

import { Job } from "@/types/job";
import type { NearPoint, SearchFilters, SearchQuery, SearchSort } from "@/types/search";
import { JobTable } from "@/components/jobs/JobTable";
import { ForemDataAttribution } from "@/features/jobs/components/ForemDataAttribution";
import { ResultsToolbar } from "@/features/jobs/components/ResultsToolbar";
import { SearchFiltersBar } from "@/features/jobs/components/SearchFiltersBar";
import { JobAlertDialog } from "@/features/jobs/components/JobAlertDialog";
import { RelatedSearches } from "@/features/jobs/components/RelatedSearches";
import { ZeroResults } from "@/features/jobs/components/ZeroResults";
import { SelectionPanel } from "@/features/jobs/components/SelectionPanel";
import { useScrollToResults } from "@/features/jobs/hooks/useScrollToResults";

interface HomeSearchResultsSectionProps {
  jobs: Job[];
  total: number;
  page: number;
  pageSize: number;
  sort: SearchSort;
  filters: SearchFilters;
  query: SearchQuery | null;
  near?: NearPoint;
  onNearChange?: (near: NearPoint | undefined) => void;
  selectedJobs: Job[];
  selectedJobIds: Set<string>;
  hasSearched: boolean;
  isSearching: boolean;
  isAuthenticated: boolean;
  isApplicationsLoaded: boolean;
  selectedCount: number;
  canCopySearchLink: boolean;
  hasKeywords: boolean;
  suggestions: string[];
  isFuzzy: boolean;
  onAddRelatedKeyword: (keyword: string) => void;
  onRelaxSearch: (patch: Partial<SearchQuery>) => void;
  isApplied: (jobId: string) => boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSortChange: (sort: SearchSort) => void;
  onFiltersChange: (filters: SearchFilters) => void;
  onOpenDetails: (job: Job) => void;
  onToggleSelection: (job: Job) => void;
  onResetSelection: () => void;
  onRemoveSelection: (job: Job) => void;
  onSendToApplications: () => void;
  onExportAll: () => void;
  onExportSelected: () => void;
  onCopySearchLink: () => Promise<void> | void;
  onTrackApplication: (job: Job) => Promise<void> | void;
  onRequireAuth: (job: Job) => void;
}

export function HomeSearchResultsSection({
  jobs,
  total,
  page,
  pageSize,
  sort,
  filters,
  query,
  near,
  onNearChange,
  selectedJobs,
  selectedJobIds,
  hasSearched,
  isSearching,
  isAuthenticated,
  isApplicationsLoaded,
  selectedCount,
  canCopySearchLink,
  hasKeywords,
  suggestions,
  isFuzzy,
  onAddRelatedKeyword,
  onRelaxSearch,
  isApplied,
  onPageChange,
  onPageSizeChange,
  onSortChange,
  onFiltersChange,
  onOpenDetails,
  onToggleSelection,
  onResetSelection,
  onRemoveSelection,
  onSendToApplications,
  onExportAll,
  onExportSelected,
  onCopySearchLink,
  onTrackApplication,
  onRequireAuth,
}: HomeSearchResultsSectionProps) {
  const resultsRef = useRef<HTMLDivElement>(null);
  const resetKey = [
    page,
    pageSize,
    sort,
    filters.regimes.join(","),
    filters.sectors.join(","),
    filters.languages.join(","),
    near ? `${near.lat},${near.lon},${near.radiusKm}` : "",
  ].join("|");

  useScrollToResults(resultsRef, resetKey);

  if (!hasSearched) {
    return null;
  }

  const hasForemJobs = jobs.some((job) => job.source === "forem");

  return (
    <section className="flex flex-col gap-4">
      <SelectionPanel
        selectedJobs={selectedJobs}
        onReset={onResetSelection}
        onRemove={onRemoveSelection}
        onSendToApplications={onSendToApplications}
      />

      <div
        ref={resultsRef}
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm"
      >
        <ResultsToolbar
          jobsCount={total}
          selectedCount={selectedCount}
          isSearching={isSearching}
          onExportAll={onExportAll}
          onExportSelected={onExportSelected}
          onCopySearchLink={onCopySearchLink}
          canCopySearchLink={canCopySearchLink}
        />

        <div className="flex flex-col gap-3 px-4 pt-3 sm:px-5">
          <SearchFiltersBar
            sort={sort}
            onSortChange={onSortChange}
            filters={filters}
            onFiltersChange={onFiltersChange}
            hasKeywords={hasKeywords}
            disabled={isSearching}
            near={near}
            onNearChange={onNearChange}
            locations={query?.locations}
          />
          {isFuzzy ? (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              Aucun résultat exact : voici des offres proches de votre saisie.
            </p>
          ) : null}
          <RelatedSearches
            keywords={query?.keywords ?? []}
            disabled={isSearching}
            onAdd={onAddRelatedKeyword}
          />
          <div className="flex flex-wrap items-center gap-2">
            <JobAlertDialog
              query={query}
              filters={filters}
              isAuthenticated={isAuthenticated}
              onRequireAuth={() => onRequireAuth(jobs[0])}
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {isSearching ? (
            <div className="flex h-64 flex-col items-center justify-center gap-4 rounded-[20px] bg-linear-to-br from-muted/10 to-muted/30">
              <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="animate-pulse font-medium text-muted-foreground">
                Analyse des offres en cours...
              </p>
            </div>
          ) : total === 0 && query ? (
            <ZeroResults
              query={query}
              suggestions={suggestions}
              onSuggestion={(keyword) => onRelaxSearch({ keywords: [keyword] })}
              onRelax={onRelaxSearch}
            />
          ) : (
            <JobTable
              data={jobs}
              totalCount={total}
              pageIndex={page}
              pageSize={pageSize}
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
              isLoading={isSearching}
              selectedJobIds={selectedJobIds}
              onToggleSelection={onToggleSelection}
              onOpenDetails={onOpenDetails}
              isAuthenticated={isAuthenticated}
              isApplicationsLoaded={isApplicationsLoaded}
              isApplied={isApplied}
              onTrackApplication={onTrackApplication}
              onRequireAuth={onRequireAuth}
            />
          )}
        </div>

        {hasForemJobs ? (
          <div className="border-t border-border/60 px-4 py-3 sm:px-5">
            <ForemDataAttribution compact />
          </div>
        ) : null}
      </div>
    </section>
  );
}
