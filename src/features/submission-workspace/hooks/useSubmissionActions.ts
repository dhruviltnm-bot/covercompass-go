import { useMutation, useQueryClient } from "@tanstack/react-query";
import { requestAdditionalDocuments } from "@/api/endpoints/submissions";

/**
 * "Request more documents" — POST /submissions/{id}/request-additional-documents. Distinct from
 * declining a report (`useRejectReport`, `useReportWorkflow.ts`): this asks for documents that
 * were never uploaded at all, without rejecting whatever's already been reviewed.
 *
 * The backend now also writes `reason` as a linked `SubmissionComment` (2026-08-19, demo guide
 * §6c) — `invalidateQueries({ queryKey: ["submissions"] })` below already covers that comment's
 * cache key too (`["submissions", submissionId, "comments"/"timeline"]`, both prefixed by
 * `"submissions"`), so `CommunicationThread`/`UploadStep`'s auto-link-to-the-open-request logic
 * pick it up on this same invalidation without any separate call.
 */
export function useRequestAdditionalDocuments(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => requestAdditionalDocuments(submissionId, reason),
    onSuccess: (submission) => {
      queryClient.setQueryData(["submissions", submissionId], submission);
      queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}
