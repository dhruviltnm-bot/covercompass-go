import { useQuery, type UseQueryResult } from "@tanstack/react-query";

interface UsePollUntilOptions<T> {
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
  /** Return true once the data reflects a terminal state — polling stops. */
  isDone: (data: T) => boolean;
  enabled?: boolean;
  intervalMs?: number;
}

/**
 * Thin wrapper around TanStack Query's `refetchInterval` implementing the `pollUntil` pattern
 * from the demo guide §12 — reused for the two real polling points in this app (document
 * virus-scan status, AI review status). Report status is never polled (CLAUDE.md §6): every
 * report-lifecycle call returns the updated `Report` synchronously.
 *
 * Polling stops automatically once `isDone` returns true, and — same as any TanStack Query
 * hook — on unmount/navigation away, so callers don't need their own cleanup effect.
 */
export function usePollUntil<T>({
  queryKey,
  queryFn,
  isDone,
  enabled = true,
  intervalMs = 2500,
}: UsePollUntilOptions<T>): UseQueryResult<T> {
  return useQuery({
    queryKey,
    queryFn,
    enabled,
    refetchInterval: (query) => {
      const data = query.state.data as T | undefined;
      if (data !== undefined && isDone(data)) return false;
      return intervalMs;
    },
  });
}
