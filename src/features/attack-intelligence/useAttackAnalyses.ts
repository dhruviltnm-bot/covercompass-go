import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAttackAnalysis,
  deleteAttackAnalysis,
  getAttackAnalysis,
  listAttackAnalyses,
  updateTalkingPoint,
} from "@/api/endpoints/attackIntelligence";
import type { AttackAnalysis, AttackAnalysisCreateRequest } from "@/api/types";

const LIST_KEY = ["attack-analyses", "list"] as const;

export function useAttackAnalyses() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listAttackAnalyses,
    refetchInterval: (query) => (query.state.data?.items.some((a) => a.status === "reading") ? 2_000 : false),
  });
}

export function useAttackAnalysis(id: string | undefined) {
  return useQuery({
    queryKey: ["attack-analyses", id],
    queryFn: () => getAttackAnalysis(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "reading" ? 2_000 : false),
  });
}

function useStore() {
  const queryClient = useQueryClient();
  return (analysis: AttackAnalysis) => {
    queryClient.setQueryData(["attack-analyses", analysis.id], analysis);
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useCreateAttackAnalysis() {
  const store = useStore();
  return useMutation({ mutationFn: (payload: AttackAnalysisCreateRequest) => createAttackAnalysis(payload), onSuccess: store });
}

export function useUpdateTalkingPoint() {
  const store = useStore();
  return useMutation({
    mutationFn: ({ id, pointId, text }: { id: string; pointId: string; text: string }) => updateTalkingPoint(id, pointId, text),
    onSuccess: store,
  });
}

export function useDeleteAttackAnalysis() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAttackAnalysis(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}
