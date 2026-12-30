import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addPresentationDocuments,
  buildPresentation,
  categorisePresentationDocument,
  createPresentation,
  deletePresentation,
  getPresentation,
  listPresentations,
  removePresentationDocument,
  updatePresentation,
  updatePresentationItem,
} from "@/api/endpoints/presentations";
import type {
  Presentation,
  PresentationCreateRequest,
  PresentationDocumentCategory,
  PresentationDocumentInput,
  PresentationInformation,
  PresentationItemUpdateRequest,
} from "@/api/types";

const LIST_KEY = ["presentations", "list"] as const;

export function usePresentations() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listPresentations,
    refetchInterval: (query) =>
      query.state.data?.items.some((p) => p.status === "building") ? 2_000 : false,
  });
}

export function usePresentation(id: string | undefined) {
  return useQuery({
    queryKey: ["presentations", id],
    queryFn: () => getPresentation(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "building" ? 2_000 : false),
  });
}

/** Every change returns the whole presentation, so the cache is replaced rather than refetched. */
function usePresentationMutation<V>(fn: (variables: V) => Promise<Presentation>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (p) => {
      queryClient.setQueryData(["presentations", p.id], p);
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

export const useCreatePresentation = () =>
  usePresentationMutation((payload: PresentationCreateRequest) => createPresentation(payload));
export const useUpdatePresentation = (id: string) =>
  usePresentationMutation((payload: PresentationInformation) => updatePresentation(id, payload));
export const useAddDocuments = (id: string) =>
  usePresentationMutation((documents: PresentationDocumentInput[]) =>
    addPresentationDocuments(id, documents),
  );
export const useCategoriseDocument = (id: string) =>
  usePresentationMutation((v: { documentId: string; category: PresentationDocumentCategory }) =>
    categorisePresentationDocument(id, v.documentId, v.category),
  );
export const useRemoveDocument = (id: string) =>
  usePresentationMutation((documentId: string) => removePresentationDocument(id, documentId));
export const useBuildPresentation = (id: string) =>
  usePresentationMutation<void>(() => buildPresentation(id));
export const useUpdateItem = (id: string) =>
  usePresentationMutation((v: { itemId: string; payload: PresentationItemUpdateRequest }) =>
    updatePresentationItem(id, v.itemId, v.payload),
  );

export function useDeletePresentation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePresentation(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}
