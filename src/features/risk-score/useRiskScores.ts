import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveRiskScore,
  createRiskScore,
  deleteRiskScore,
  getRiskScore,
  listRiskScores,
  reopenRiskScore,
  rescoreRiskScore,
  updateRiskScoreAnswer,
} from "@/api/endpoints/riskScores";
import type { RiskScoreCreateRequest, RiskScoreRecord } from "@/api/types";

const LIST_KEY = ["risk-scores", "list"] as const;

export function useRiskScores(enabled = true) {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listRiskScores,
    enabled,
    // Keep checking while an uploaded fact finder is still being read.
    refetchInterval: (query) => (query.state.data?.items.some((r) => r.status === "reading") ? 2_000 : false),
  });
}

export function useRiskScore(id: string | undefined) {
  return useQuery({
    queryKey: ["risk-scores", id],
    queryFn: () => getRiskScore(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "reading" ? 2_000 : false),
  });
}

/** Every write returns the whole risk score: put it straight in the cache. */
function useStore() {
  const queryClient = useQueryClient();
  return (record: RiskScoreRecord) => {
    queryClient.setQueryData(["risk-scores", record.id], record);
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useCreateRiskScore() {
  const store = useStore();
  return useMutation({ mutationFn: (payload: RiskScoreCreateRequest) => createRiskScore(payload), onSuccess: store });
}

export function useUpdateRiskAnswer(id: string) {
  const store = useStore();
  return useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string | null }) => updateRiskScoreAnswer(id, questionId, value),
    onSuccess: store,
  });
}

export function useRescore(id: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => rescoreRiskScore(id), onSuccess: store });
}

export function useApproveRiskScore(id: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => approveRiskScore(id), onSuccess: store });
}

export function useReopenRiskScore(id: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => reopenRiskScore(id), onSuccess: store });
}

export function useDeleteRiskScore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRiskScore(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}
