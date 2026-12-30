import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addCoverDocuments,
  confirmCoverPolicies,
  createCoverCheck,
  deleteCoverCheck,
  getCoverCheck,
  listCoverChecks,
  reopenCoverCheck,
  saveCoverPolicies,
} from "@/api/endpoints/coverChecks";
import type { CoverCheck, CoverCheckCreateRequest, CoverPolicy } from "@/api/types";

const LIST_KEY = ["cover-checks", "list"] as const;

export function useCoverChecks(enabled = true) {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listCoverChecks,
    enabled,
    refetchInterval: (query) =>
      query.state.data?.items.some((c) => c.status === "reading") ? 2_000 : false,
  });
}

export function useCoverCheck(id: string | undefined) {
  return useQuery({
    queryKey: ["cover-checks", id],
    queryFn: () => getCoverCheck(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "reading" ? 2_000 : false),
  });
}

/** Every change returns the whole check, so the cache is replaced rather than refetched. */
function useCoverMutation<V>(fn: (variables: V) => Promise<CoverCheck>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (check) => {
      queryClient.setQueryData(["cover-checks", check.id], check);
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

export const useCreateCoverCheck = () =>
  useCoverMutation((payload: CoverCheckCreateRequest) => createCoverCheck(payload));
export const useSavePolicies = (id: string) =>
  useCoverMutation((policies: CoverPolicy[]) => saveCoverPolicies(id, policies));
export const useAddCoverDocuments = (id: string) =>
  useCoverMutation(
    (v: { policies: CoverPolicy[]; documents: CoverCheckCreateRequest["documents"] }) =>
      addCoverDocuments(id, v.policies, v.documents),
  );
export const useConfirmPolicies = (id: string) =>
  useCoverMutation((policies: CoverPolicy[]) => confirmCoverPolicies(id, policies));
export const useReopenCoverCheck = (id: string) =>
  useCoverMutation<void>(() => reopenCoverCheck(id));

export function useDeleteCoverCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCoverCheck(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}
