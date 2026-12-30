import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getLatestFleetRatingCalculation,
  runFleetRatingCalculation,
} from "@/api/endpoints/fleet";
import type { FleetRatingCalculationRequest } from "@/api/types";
import { ApiError } from "@/lib/errors";

export const latestFleetRatingQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "fleet-rating-calculations", "latest"] as const;

/**
 * GET .../fleet-rating-calculations/latest — 404s if the engine has never been run for this
 * submission yet (demo guide §6a); treated as "no calculation yet" rather than an error, so
 * Screen 4 can render its empty/first-run state.
 */
export function useLatestFleetRatingCalculation(submissionId: string) {
  return useQuery({
    queryKey: latestFleetRatingQueryKey(submissionId),
    queryFn: async () => {
      try {
        return await getLatestFleetRatingCalculation(submissionId);
      } catch (error) {
        if (error instanceof ApiError && error.isNotFound) return null;
        throw error;
      }
    },
  });
}

/**
 * POST .../fleet-rating-calculations — synchronous, no polling (demo guide §6a/§6b Screen 4).
 * Every call adds a new immutable calculation (and a new AIReview) rather than overwriting the
 * previous one — "Recalculate" is just calling this again.
 */
export function useRunFleetRatingCalculation(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: FleetRatingCalculationRequest) =>
      runFleetRatingCalculation(submissionId, payload),
    onSuccess: (calculation) =>
      queryClient.setQueryData(latestFleetRatingQueryKey(submissionId), calculation),
  });
}
