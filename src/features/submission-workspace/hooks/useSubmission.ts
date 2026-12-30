import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSubmission, updateSubmission } from "@/api/endpoints/submissions";
import type { SubmissionUpdateRequest } from "@/api/types";

export function useSubmission(submissionId: string) {
  return useQuery({
    queryKey: ["submissions", submissionId],
    queryFn: () => getSubmission(submissionId),
  });
}

/**
 * Backfills submission metadata (`insured_company_name`/`insured_company_number`) once AI
 * analysis extracts it — see `updateSubmission`'s docstring for why this must stay a silent,
 * best-effort call rather than surfacing errors to the user (a Broker calling this after the
 * submission has left `draft` will 403, by design).
 */
export function useUpdateSubmission(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SubmissionUpdateRequest) => updateSubmission(submissionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}
