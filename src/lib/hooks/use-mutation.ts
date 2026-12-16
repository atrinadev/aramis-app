"use client";

import { useCallback, useState } from "react";
import { invalidateQueries } from "./query-cache";

export interface UseMutationOptions<TResult> {
  /** Cache key prefix (or prefixes) to invalidate after a successful write. */
  invalidate?: string | string[];
  onSuccess?: (result: TResult) => void;
  onError?: (error: Error) => void;
}

export interface UseMutationResult<TArgs extends unknown[], TResult> {
  run: (...args: TArgs) => Promise<TResult | null>;
  isPending: boolean;
  error: Error | null;
  reset: () => void;
}

/** Write-side counterpart of `useQuery`. */
export function useMutation<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: UseMutationOptions<TResult> = {},
): UseMutationResult<TArgs, TResult> {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const run = useCallback(
    async (...args: TArgs) => {
      setIsPending(true);
      setError(null);
      try {
        const result = await fn(...args);
        const prefixes = options.invalidate;
        if (prefixes) {
          for (const prefix of Array.isArray(prefixes) ? prefixes : [prefixes])
            invalidateQueries(prefix);
        }
        options.onSuccess?.(result);
        return result;
      } catch (cause) {
        const normalised = cause instanceof Error ? cause : new Error("عملیات ناموفق بود.");
        setError(normalised);
        options.onError?.(normalised);
        return null;
      } finally {
        setIsPending(false);
      }
    },
    [fn, options],
  );

  const reset = useCallback(() => setError(null), []);

  return { run, isPending, error, reset };
}
