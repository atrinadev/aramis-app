"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { appConfig } from "@/lib/config";
import { isFresh, readCache, useCacheVersion, writeCache } from "./query-cache";

export class QueryError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "QueryError";
  }
}

export interface UseQueryOptions {
  enabled?: boolean;
  staleTime?: number;
}

export interface UseQueryResult<T> {
  data: T | undefined;
  error: Error | null;
  isLoading: boolean;
  isRefreshing: boolean;
  refetch: () => void;
}

/**
 * Minimal data-fetching hook with an in-memory cache and revalidation.
 *
 * Deliberately small: features only depend on this interface, so swapping in
 * TanStack Query (or generating server components) later is a contained change.
 */
export function useQuery<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: UseQueryOptions = {},
): UseQueryResult<T> {
  const { enabled = true, staleTime = appConfig.queryStaleTime } = options;
  const version = useCacheVersion();
  const [nonce, setNonce] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const initial = readCache<T>(key);
  const [data, setData] = useState<T | undefined>(() => initial?.data);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(() => enabled && !initial);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    const cached = readCache<T>(key);
    const fresh = isFresh(key) && nonce === 0;
    let cancelled = false;

    if (cached) setData(cached.data);
    setError(null);
    setIsLoading(!cached);
    setIsRefreshing(Boolean(cached));

    if (fresh) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    const controller = new AbortController();
    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (cancelled) return;
        writeCache(key, result);
        setData(result);
        setIsLoading(false);
        setIsRefreshing(false);
      })
      .catch((cause: unknown) => {
        if (cancelled || controller.signal.aborted) return;
        setError(cause instanceof Error ? cause : new QueryError("خطا در دریافت اطلاعات", cause));
        setIsLoading(false);
        setIsRefreshing(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // `staleTime` and `version` intentionally participate so invalidations refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, version, nonce, staleTime]);

  const refetch = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  return { data, error, isLoading, isRefreshing, refetch };
}
