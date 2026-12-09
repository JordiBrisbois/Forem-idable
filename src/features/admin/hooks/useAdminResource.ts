"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";

interface ApiResponse<T> {
  response: Response;
  data: T;
}

export function useAdminResource<T>({
  isAuthorized,
  queryKey,
  fetchFn,
  extract,
  errorMessage,
}: {
  isAuthorized: boolean;
  queryKey: readonly unknown[];
  fetchFn: () => Promise<ApiResponse<Record<string, unknown>>>;
  extract: (data: Record<string, unknown>) => T[] | undefined;
  errorMessage: string;
}) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { response, data } = await fetchFn();
      const extracted = extract(data);

      if (!response.ok || !extracted) {
        throw new Error((data.error as string | undefined) || errorMessage);
      }

      return extracted;
    },
    enabled: isAuthorized,
  });

  const setItems = useCallback<React.Dispatch<React.SetStateAction<T[]>>>(
    (updater) => {
      queryClient.setQueryData<T[]>(queryKey, (current) => {
        const entries = current ?? [];
        return typeof updater === "function" ? updater(entries) : updater;
      });
    },
    [queryClient, queryKey]
  );

  const load = useCallback(async () => {
    if (!isAuthorized) {
      return;
    }

    setFeedback(null);
    await queryClient.invalidateQueries({ queryKey });
  }, [isAuthorized, queryClient, queryKey]);

  const items = useMemo(() => query.data ?? [], [query.data]);
  const isLoading = isAuthorized && query.isPending;
  const loadError =
    query.error instanceof Error
      ? query.error.message
      : query.error
        ? errorMessage
        : null;

  return useMemo(
    () => ({
      items,
      setItems,
      feedback: feedback ?? loadError,
      setFeedback,
      isLoading,
      load,
    }),
    [items, setItems, feedback, loadError, isLoading, load]
  );
}
