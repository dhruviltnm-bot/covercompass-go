import { useQuery } from "@tanstack/react-query";
import { listSubmissions } from "@/api/endpoints/submissions";
import type { SubmissionListItem } from "@/api/types";

const PAGE_SIZE = 100;
/** A safety stop, not a product limit: 20 pages is 2,000 submissions. */
const MAX_PAGES = 20;

export interface AllSubmissions {
  items: SubmissionListItem[];
  total: number;
  /** True when the safety stop was hit, so the figures cover only part of the data. */
  truncated: boolean;
}

/**
 * Every submission this viewer can see, for the dashboard's figures (2026-11-04). Unlike
 * `useSubmissions` (one page of 100, enough for a table), the figures must count everything, so
 * this pages through `GET /submissions` until `total` is reached. The API has no aggregate
 * endpoint yet (`GET /dashboard/statistics` is in the spec with no response shape), so the counting
 * happens in the browser (`dashboardMetrics.ts`). RBAC scopes the list server-side, as for the
 * table. The `["submissions", ...]` key means any mutation that already invalidates the
 * submissions list refreshes the figures too.
 */
export function useAllSubmissions() {
  return useQuery({
    queryKey: ["submissions", "all"],
    queryFn: async (): Promise<AllSubmissions> => {
      const items: SubmissionListItem[] = [];
      let total = 0;
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const response = await listSubmissions({ page, page_size: PAGE_SIZE });
        items.push(...response.items);
        total = response.total;
        if (items.length >= total || response.items.length < PAGE_SIZE) break;
      }
      return { items, total, truncated: items.length < total };
    },
  });
}
