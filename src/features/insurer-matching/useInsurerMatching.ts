import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAppetiteGuide,
  deleteAppetiteGuide,
  getInsurerMatches,
  listAppetiteGuides,
  runInsurerMatching,
  setShortlisted,
} from "@/api/endpoints/insurerMatching";
import type { AppetiteGuideCreateRequest, InsurerMatchResult } from "@/api/types";

const GUIDES_KEY = ["appetite-guides"] as const;
const matchesKey = (clientId: string) => ["insurer-matches", clientId] as const;

export function useAppetiteGuides() {
  return useQuery({
    queryKey: GUIDES_KEY,
    queryFn: listAppetiteGuides,
    refetchInterval: (query) => (query.state.data?.items.some((g) => g.status === "processing") ? 2_000 : false),
  });
}

export function useCreateAppetiteGuide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AppetiteGuideCreateRequest) => createAppetiteGuide(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GUIDES_KEY }),
  });
}

export function useDeleteAppetiteGuide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAppetiteGuide(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GUIDES_KEY }),
  });
}

export function useInsurerMatches(clientId: string | null) {
  return useQuery({
    queryKey: matchesKey(clientId ?? ""),
    queryFn: () => getInsurerMatches(clientId as string),
    enabled: Boolean(clientId),
  });
}

function useStoreMatches() {
  const queryClient = useQueryClient();
  return (result: InsurerMatchResult) => queryClient.setQueryData(matchesKey(result.client_id), result);
}

export function useRunInsurerMatching() {
  const store = useStoreMatches();
  return useMutation({ mutationFn: (clientId: string) => runInsurerMatching(clientId), onSuccess: store });
}

export function useSetShortlisted() {
  const store = useStoreMatches();
  return useMutation({
    mutationFn: ({ clientId, guideId, shortlisted }: { clientId: string; guideId: string; shortlisted: boolean }) =>
      setShortlisted(clientId, guideId, shortlisted),
    onSuccess: store,
  });
}
