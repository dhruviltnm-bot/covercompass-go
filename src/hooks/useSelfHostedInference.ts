import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePollUntil } from "@/hooks/usePollUntil";
import {
  disableSelfHostedInference,
  enableSelfHostedInference,
  getSelfHostedInferenceStatus,
} from "@/api/endpoints/aiReviews";
import type { SelfHostedInferenceStatus } from "@/api/types";

export const selfHostedInferenceStatusQueryKey = ["self-hosted-inference", "status"] as const;

/**
 * GET /self-hosted-inference/status — readable by any authenticated user (demo guide §7). Polls
 * every 5s only while the node is mid cold-start (`enabled && !ready`, a real few-minutes EC2 +
 * driver + model load per the guide) so the Super Admin toggle and the Analyze step's provider
 * picker both see "Ready" land without a manual refresh; otherwise fetches once.
 */
export function useSelfHostedInferenceStatus() {
  return usePollUntil<SelfHostedInferenceStatus>({
    queryKey: selfHostedInferenceStatusQueryKey,
    queryFn: getSelfHostedInferenceStatus,
    isDone: (status) => !status.enabled || status.ready,
    intervalMs: 5000,
  });
}

/** POST /self-hosted-inference/enable — Super Admin only, 403 for anyone else. */
export function useEnableSelfHostedInference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enableSelfHostedInference,
    onSuccess: (status) => {
      queryClient.setQueryData(selfHostedInferenceStatusQueryKey, status);
    },
  });
}

/** POST /self-hosted-inference/disable — Super Admin only, 403 for anyone else — the only way to actually stop the GPU node billing. */
export function useDisableSelfHostedInference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disableSelfHostedInference,
    onSuccess: (status) => {
      queryClient.setQueryData(selfHostedInferenceStatusQueryKey, status);
    },
  });
}
