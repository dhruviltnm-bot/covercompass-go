import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSubmission } from "@/api/endpoints/submissions";
import type { Submission, SubmissionAudience } from "@/api/types";

/**
 * "New Fleet Submission" (demo guide §6b Screen 1), **manual entry method only** — called from
 * `NewFleetSubmissionPage` once the user has picked "Enter details manually" on
 * `ChooseEntryMethodStep`, not directly from the dashboard button. Unlike the "Upload documents"
 * method (`useStartFleetDocumentSubmission`), there's no file-picking step first: the engine runs
 * off Vehicle Schedule/CCE data entered directly on the next screens, so the submission can be
 * created immediately once this method is chosen.
 */
export function useStartFleetSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (args?: {
      notes?: string;
      insuredCompanyName?: string;
      insuredCompanyNumber?: string;
      brokerId?: string;
      brokerContactId?: string;
      sendTo?: SubmissionAudience;
      /** With "everyone": the insurers picked on Cover Compass. */
      insurerIds?: string[];
    }): Promise<Submission> =>
      createSubmission(
        args?.notes,
        "haulage_fleet",
        args?.insuredCompanyName,
        args?.insuredCompanyNumber,
        args?.brokerId,
        args?.brokerContactId,
        args?.sendTo,
        args?.insurerIds,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}
