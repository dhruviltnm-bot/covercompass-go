import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePollUntil } from "@/hooks/usePollUntil";
import { listAiReviews, retryAiAnalysis } from "@/api/endpoints/aiReviews";
import type { AIProvider, AIReview } from "@/api/types";

export const aiReviewsQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "ai-reviews"] as const;

/**
 * Poll target for AI analysis completion (demo guide §7/§12). Only actively polls while
 * `pollingAnalysisResultId` is set (i.e. a `retry` call is in flight this session) — otherwise it
 * just fetches once, since there's nothing in this session waiting on a status change.
 */
export function useAiReviews(submissionId: string, pollingAnalysisResultId: string | null) {
  return usePollUntil<AIReview[]>({
    queryKey: aiReviewsQueryKey(submissionId),
    queryFn: async () => {
      const reviews = await listAiReviews(submissionId);
      console.debug("[AI Analysis] poll tick — reviews fetched:", {
        pollingAnalysisResultId,
        reviews: reviews.map((r) => ({
          id: r.id,
          ai_analysis_result_id: r.ai_analysis_result_id,
          status: r.status,
          provider: r.provider,
          routing_mode: r.routing_mode,
          override_reason: r.override_reason,
        })),
      });
      return reviews;
    },
    isDone: (reviews) => {
      if (!pollingAnalysisResultId) return true;
      const done = reviews.some(
        (r) => r.ai_analysis_result_id === pollingAnalysisResultId && r.status === "generated",
      );
      console.debug("[AI Analysis] isDone check:", { pollingAnalysisResultId, done });
      return done;
    },
  });
}

/**
 * POST .../ai-reviews/retry — this is the "Run AI Analysis" button (CLAUDE.md §7). Takes the
 * `AIProvider` the user picked in `AnalyzeStep` and forwards it as `force_provider` — no
 * `override_reason` needed here even away from `"auto"` (demo guide §7: that's only required on
 * the dedicated `force-provider` endpoint for re-running an existing review, not on `retry`).
 */
export function useRetryAiAnalysis(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (provider: AIProvider) => {
      console.debug("[AI Analysis] retry request:", {
        submissionId,
        payload: { force_provider: provider },
      });
      const result = await retryAiAnalysis(submissionId, { force_provider: provider });
      console.debug("[AI Analysis] retry response (AIAnalysisResult):", result);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiReviewsQueryKey(submissionId) });
    },
    onError: (error) => {
      console.debug("[AI Analysis] retry request failed:", error);
    },
  });
}
