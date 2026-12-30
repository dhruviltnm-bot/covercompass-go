import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateSubmissionStatus } from "@/api/endpoints/submissions";

/** Backs the dashboard's "Delete" row action — see `updateSubmissionStatus` for why this is an
 * `archived` status transition rather than a real DELETE (the API has none for a submission). */
export function useArchiveSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (submissionId: string) => updateSubmissionStatus(submissionId, "archived"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}
