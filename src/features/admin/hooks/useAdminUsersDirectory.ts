"use client";

import { useMemo, useState } from "react";
import type { UserRole } from "@/types/auth";
import type { CoachUserSummary } from "@/types/coach";

const PAGE_SIZE = 10;

export function useAdminUsersDirectory(users: CoachUserSummary[]) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"all" | UserRole>("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((entry) => {
      if (role !== "all" && entry.role !== role) return false;
      if (!query) return true;
      return [entry.firstName, entry.lastName, entry.email, ...entry.groupNames]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [users, role, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return {
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setPage(1);
    },
    role,
    setRole: (value: "all" | UserRole) => {
      setRole(value);
      setPage(1);
    },
    page: safePage,
    setPage,
    pageCount,
    pageSize: PAGE_SIZE,
    filtered,
    visible,
  };
}
