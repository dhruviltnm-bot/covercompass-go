import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listActivity, markActivityRead } from "@/api/endpoints/activity";
import type { ActivityScope } from "@/api/types";

const KEY = ["activity"] as const;

export interface ActivityFilters {
  scope?: ActivityScope;
  organisation?: string;
  area?: string;
}

/** The Activity page's feed. */
export function useActivity(filters: ActivityFilters) {
  return useQuery({ queryKey: [...KEY, "list", filters], queryFn: () => listActivity(filters) });
}

/**
 * The bell and the sidebar badge: new activity by other people. Checked every 30 seconds, since the
 * demo has no push; anything the person does themselves refreshes it straight away (below).
 */
export function useRecentActivity() {
  return useQuery({
    queryKey: [...KEY, "recent"],
    queryFn: () => listActivity({ limit: 8 }),
    refetchInterval: 30_000,
  });
}

export function useMarkActivityRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markActivityRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
