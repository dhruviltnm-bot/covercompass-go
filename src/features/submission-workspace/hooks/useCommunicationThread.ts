import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSubmissionComments,
  getSubmissionTimeline,
  postSubmissionComment,
} from "@/api/endpoints/submissions";
import type { SubmissionComment } from "@/api/types";

const timelineKey = (submissionId: string) => ["submissions", submissionId, "timeline"] as const;
const commentsKey = (submissionId: string) => ["submissions", submissionId, "comments"] as const;

/** GET /submissions/{id}/timeline — the enriched thread (demo guide §6c). Not polled — refetched
 * on mount and after this submission's own mutations (comment/upload/request-documents) succeed.
 * `enabled` defaults to true (the workspace always wants it); the dashboard's "View activity"
 * modal (`SubmissionRow.tsx`) passes `false` until opened, so listing many rows doesn't fire a
 * timeline fetch per row. */
export function useSubmissionTimeline(submissionId: string, enabled = true) {
  return useQuery({
    queryKey: timelineKey(submissionId),
    queryFn: () => getSubmissionTimeline(submissionId),
    enabled: Boolean(submissionId) && enabled,
  });
}

/**
 * GET /submissions/{id}/comments (demo guide §6c) — used only to find the latest still-open
 * additional-documents request so `UploadStep` can auto-link a reply's document batch to it via
 * `responds_to_comment_id`; the thread UI itself renders from `useSubmissionTimeline` instead.
 */
export function useSubmissionComments(submissionId: string) {
  return useQuery({
    queryKey: commentsKey(submissionId),
    queryFn: () => getSubmissionComments(submissionId),
    enabled: Boolean(submissionId),
  });
}

/** Most recent `additional_documents_request` comment, if any — see `useSubmissionComments` above. */
export function latestDocumentRequestComment(
  comments: SubmissionComment[] | undefined,
): SubmissionComment | null {
  const requests = (comments ?? [])
    .filter((c) => c.comment_type === "additional_documents_request")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return requests[0] ?? null;
}

/** POST /submissions/{id}/comments — post a general note on the thread. */
export function usePostSubmissionComment(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (comment: string) =>
      postSubmissionComment(submissionId, { comment, comment_type: "general" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timelineKey(submissionId) });
      queryClient.invalidateQueries({ queryKey: commentsKey(submissionId) });
    },
  });
}

export { timelineKey, commentsKey };
