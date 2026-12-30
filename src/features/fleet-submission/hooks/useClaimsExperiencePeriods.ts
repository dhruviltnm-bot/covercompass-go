import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createClaimsExperiencePeriod,
  listClaimsExperiencePeriods,
} from "@/api/endpoints/fleet";
import type { ClaimsExperiencePeriodCreateRequest } from "@/api/types";

export const cceQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "claims-experience-periods"] as const;

/** GET .../claims-experience-periods — Screen 3's CCE table (demo guide §6b). */
export function useClaimsExperiencePeriods(submissionId: string) {
  return useQuery({
    queryKey: cceQueryKey(submissionId),
    queryFn: () => listClaimsExperiencePeriods(submissionId),
  });
}

/** POST .../claims-experience-periods — one call per 12-month period. */
export function useCreateClaimsExperiencePeriod(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ClaimsExperiencePeriodCreateRequest) =>
      createClaimsExperiencePeriod(submissionId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cceQueryKey(submissionId) }),
  });
}
