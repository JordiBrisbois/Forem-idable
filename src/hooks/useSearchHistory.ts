"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SearchQuery } from "@/types/search";
import { SearchHistoryEntry } from "@/features/jobs/types/searchHistory";
import {
  fetchSearchHistory,
  addSearchHistoryEntry as apiAddSearchHistoryEntry,
  clearSearchHistory as apiClearSearchHistory,
} from "@/lib/api/searchHistory";

// Zod only runs when a signed-in visitor actually loads history. Keeping the
// import here means the public landing never downloads the validator (~105 KB
// raw) for a request it will not make.
async function parseHistory(value: unknown): Promise<SearchHistoryEntry[]> {
  const { searchHistoryArraySchema } = await import(
    "@/features/jobs/types/searchHistory.schemas"
  );
  const parsed = searchHistoryArraySchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function useSearchHistory() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setHistory([]);
      setIsLoaded(true);
      return;
    }

    setIsLoaded(false);

    try {
      const { data } = await fetchSearchHistory();
      setHistory(await parseHistory(data.history));
    } catch {
      setHistory([]);
    } finally {
      setIsLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    // The load is asynchronous by nature: start it in a task so the effect
    // itself does not schedule a synchronous state update.
    void (async () => {
      if (isAuthLoading) return;
      await refresh();
    })();
  }, [isAuthLoading, refresh]);

  const addEntry = async (state: SearchQuery) => {
    if (!user) return false;

    const entry: SearchHistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      state,
      createdAt: new Date().toISOString(),
    };

    try {
      const { data } = await apiAddSearchHistoryEntry(entry);
      setHistory(await parseHistory(data.history));
      return true;
    } catch {
      return false;
    }
  };

  const clearHistory = async () => {
    if (!user) return false;

    try {
      await apiClearSearchHistory();
      setHistory([]);
      return true;
    } catch {
      return false;
    }
  };

  return { history, addEntry, clearHistory, isLoaded, isAuthenticated: Boolean(user) };
}
