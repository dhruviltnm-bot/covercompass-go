import { apiFetch } from "@/api/client";
import type {
  AIAnalysisResult,
  AIReview,
  AIReviewRetryRequest,
  SelfHostedInferenceStatus,
} from "@/api/types";

/**
 * POST /api/v1/submissions/{id}/ai-reviews/retry — the "Run AI Analysis" trigger. Named "retry"
 * in the spec but it's also the *first*-run trigger; there's no separate endpoint (CLAUDE.md §7).
 */
export function retryAiAnalysis(
  submissionId: string,
  payload: AIReviewRetryRequest = {},
): Promise<AIAnalysisResult> {
  return apiFetch<AIAnalysisResult>(`/submissions/${submissionId}/ai-reviews/retry`, {
    method: "POST",
    body: payload,
  });
}

/** GET /api/v1/submissions/{id}/ai-reviews — the poll target for AI analysis completion. */
export function listAiReviews(submissionId: string): Promise<AIReview[]> {
  return apiFetch<AIReview[]>(`/submissions/${submissionId}/ai-reviews`);
}

/**
 * Added 2026-08-27 (spec) — the self-hosted GPU inference node is a real EC2 instance billed by
 * the hour and does not scale itself down when idle, so a Super Admin has to explicitly start and
 * stop it (demo guide §7 "Self-Hosted GPU Toggle"). `status` is readable by any authenticated
 * user; `enable`/`disable` are Super Admin only (403 for anyone else).
 */
export function getSelfHostedInferenceStatus(): Promise<SelfHostedInferenceStatus> {
  return apiFetch<SelfHostedInferenceStatus>("/self-hosted-inference/status");
}

export function enableSelfHostedInference(): Promise<SelfHostedInferenceStatus> {
  return apiFetch<SelfHostedInferenceStatus>("/self-hosted-inference/enable", {
    method: "POST",
  });
}

export function disableSelfHostedInference(): Promise<SelfHostedInferenceStatus> {
  return apiFetch<SelfHostedInferenceStatus>("/self-hosted-inference/disable", {
    method: "POST",
  });
}
