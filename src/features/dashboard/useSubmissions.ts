import { useQuery } from "@tanstack/react-query";
import { listSubmissions } from "@/api/endpoints/submissions";

/**
 * Backs the dashboard's "Your submissions" list. Switched (2026-08-19) to the enriched
 * `GET /submissions` (demo guide §5a) — one request now returns `display_status`, resolved
 * broker/underwriter names, and live document counts, replacing the previous approach of
 * fetching each row's documents/AI-reviews/report separately and deriving status client-side
 * (`SubmissionRow.tsx` no longer needs per-row hooks at all).
 *
 * `page_size: 100` is a pragmatic single-page cap for this demo, not real pagination — RBAC
 * already scopes results to what this viewer can see, and a company/broker realistically won't
 * exceed 100 submissions in this POC. `total` is still surfaced so the page can flag it if that
 * ever stops being true, rather than silently truncating.
 */
export function useSubmissions() {
  return useQuery({
    queryKey: ["submissions", "list", { page_size: 100 }],
    queryFn: () => listSubmissions({ page: 1, page_size: 100 }),
  });
}
