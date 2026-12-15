"use client";

import { useCallback, useMemo, useState } from "react";
import { ApplicationModeFilter, filterApplications } from "@/features/applications/utils";
import { JobApplication } from "@/types/application";

const APPLICATIONS_PAGE_SIZE = 20;

interface UseApplicationsFiltersOptions {
  applications: JobApplication[];
  hasUnreadCoachUpdate: (application: JobApplication) => boolean;
}

export function useApplicationsFilters({
  applications,
  hasUnreadCoachUpdate,
}: UseApplicationsFiltersOptions) {
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<ApplicationModeFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredApplications = useMemo(
    () =>
      filterApplications(applications, {
        search,
        modeFilter,
        hasUnreadCoachUpdate,
      }),
    [applications, hasUnreadCoachUpdate, modeFilter, search],
  );

  const applicationsPageCount = Math.max(
    1,
    Math.ceil(filteredApplications.length / APPLICATIONS_PAGE_SIZE),
  );
  const effectiveApplicationsPage = Math.min(currentPage, applicationsPageCount);
  const paginatedApplications = useMemo(() => {
    const start = (effectiveApplicationsPage - 1) * APPLICATIONS_PAGE_SIZE;
    return filteredApplications.slice(start, start + APPLICATIONS_PAGE_SIZE);
  }, [effectiveApplicationsPage, filteredApplications]);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setCurrentPage(1);
  }, []);

  const handleModeFilterChange = useCallback((value: ApplicationModeFilter) => {
    setModeFilter(value);
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSearch("");
    setModeFilter("all");
    setCurrentPage(1);
  }, []);

  return {
    search,
    modeFilter,
    currentPage,
    setCurrentPage,
    filteredApplications,
    paginatedApplications,
    applicationsPageCount,
    effectiveApplicationsPage,
    pageSize: APPLICATIONS_PAGE_SIZE,
    handleSearchChange,
    handleModeFilterChange,
    resetFilters,
  };
}
