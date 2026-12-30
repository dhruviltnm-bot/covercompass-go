import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createChecklist,
  createPlacement,
  deleteChecklist,
  getPlacement,
  listChecklists,
  listPlacements,
  setPromptConfirmed,
  setStageChecked,
  signOffPlacement,
  updateChecklist,
} from "@/api/endpoints/placements";
import type { ComparisonStage, Placement } from "@/api/types";

const LIST_KEY = ["placements", "list"] as const;
const CHECKLISTS_KEY = ["comparison-checklists"] as const;

export function usePlacements(enabled = true) {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listPlacements,
    enabled,
    refetchInterval: (query) => (query.state.data?.items.some((p) => p.stage === "reading") ? 2_000 : false),
  });
}

export function usePlacement(placementId: string | undefined) {
  return useQuery({
    queryKey: ["placements", placementId],
    queryFn: () => getPlacement(placementId as string),
    enabled: Boolean(placementId),
    refetchInterval: (query) => (query.state.data?.stage === "reading" ? 2_000 : false),
  });
}

function useStore() {
  const queryClient = useQueryClient();
  return (placement: Placement) => {
    queryClient.setQueryData(["placements", placement.id], placement);
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useCreatePlacement() {
  const store = useStore();
  return useMutation({
    mutationFn: (documents: { name: string; size_bytes: number }[]) => createPlacement(documents),
    onSuccess: store,
  });
}

export function useSetStageChecked(placementId: string) {
  const store = useStore();
  return useMutation({
    mutationFn: ({ stage, checked }: { stage: ComparisonStage; checked: boolean }) => setStageChecked(placementId, stage, checked),
    onSuccess: store,
  });
}

export function useSignOffPlacement(placementId: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => signOffPlacement(placementId), onSuccess: store });
}

export function useChecklists() {
  return useQuery({ queryKey: CHECKLISTS_KEY, queryFn: listChecklists });
}

function useInvalidateChecklists() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: CHECKLISTS_KEY });
    // Open comparisons re-order their wordings to the new checklist.
    void queryClient.invalidateQueries({ queryKey: ["placements"] });
  };
}

export function useCreateChecklist() {
  const invalidate = useInvalidateChecklists();
  return useMutation({ mutationFn: (classOfBusiness: string) => createChecklist(classOfBusiness), onSuccess: invalidate });
}

export function useUpdateChecklist() {
  const invalidate = useInvalidateChecklists();
  return useMutation({
    mutationFn: ({ id, areas }: { id: string; areas: string[] }) => updateChecklist(id, areas),
    onSuccess: invalidate,
  });
}

export function useDeleteChecklist() {
  const invalidate = useInvalidateChecklists();
  return useMutation({ mutationFn: (id: string) => deleteChecklist(id), onSuccess: invalidate });
}

export function useSetPromptConfirmed(placementId: string) {
  const store = useStore();
  return useMutation({
    mutationFn: ({ promptId, confirmed }: { promptId: string; confirmed: boolean }) => setPromptConfirmed(placementId, promptId, confirmed),
    onSuccess: store,
  });
}
