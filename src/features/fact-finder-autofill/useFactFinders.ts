import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addFactFinderDocuments,
  createFactFinder,
  deleteFactFinder,
  deleteTemplate,
  finaliseFactFinder,
  getFactFinder,
  listFactFinders,
  listTemplates,
  reopenFactFinder,
  updateFactFinderAnswer,
  updateTemplate,
  updateTemplateScoring,
  uploadTemplate,
} from "@/api/endpoints/factFinders";
import type {
  FactFinder,
  FactFinderAnswerUpdateRequest,
  FactFinderCreateRequest,
  FactFinderDocument,
  FactFinderTemplateCreateRequest,
  TemplateScoringUpdateRequest,
} from "@/api/types";

const TEMPLATES_KEY = ["fact-finder-templates"] as const;
const LIST_KEY = ["fact-finders", "list"] as const;

export function useTemplates() {
  return useQuery({ queryKey: TEMPLATES_KEY, queryFn: listTemplates });
}

function useInvalidateTemplates() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TEMPLATES_KEY });
}

export function useUploadTemplate() {
  const invalidate = useInvalidateTemplates();
  return useMutation({ mutationFn: (payload: FactFinderTemplateCreateRequest) => uploadTemplate(payload), onSuccess: invalidate });
}

export function useUpdateTemplate() {
  const invalidate = useInvalidateTemplates();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; is_default?: boolean } }) => updateTemplate(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteTemplate() {
  const invalidate = useInvalidateTemplates();
  return useMutation({ mutationFn: (id: string) => deleteTemplate(id), onSuccess: invalidate });
}

export function useFactFinders() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: listFactFinders,
    // Keep checking while any is still being read.
    refetchInterval: (query) => (query.state.data?.items.some((f) => f.status === "reading") ? 2_000 : false),
  });
}

export function useFactFinder(id: string | undefined) {
  return useQuery({
    queryKey: ["fact-finders", id],
    queryFn: () => getFactFinder(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "reading" ? 2_000 : false),
  });
}

/** Every write returns the whole fact finder: put it straight in the cache. */
function useStore() {
  const queryClient = useQueryClient();
  return (factFinder: FactFinder) => {
    queryClient.setQueryData(["fact-finders", factFinder.id], factFinder);
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useCreateFactFinder() {
  const store = useStore();
  return useMutation({ mutationFn: (payload: FactFinderCreateRequest) => createFactFinder(payload), onSuccess: store });
}

export function useUpdateAnswer(factFinderId: string) {
  const store = useStore();
  return useMutation({
    mutationFn: ({ questionId, payload }: { questionId: string; payload: FactFinderAnswerUpdateRequest }) =>
      updateFactFinderAnswer(factFinderId, questionId, payload),
    onSuccess: store,
  });
}

export function useAddDocuments(factFinderId: string) {
  const store = useStore();
  return useMutation({ mutationFn: (documents: FactFinderDocument[]) => addFactFinderDocuments(factFinderId, documents), onSuccess: store });
}

export function useFinalise(factFinderId: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => finaliseFactFinder(factFinderId), onSuccess: store });
}

export function useReopen(factFinderId: string) {
  const store = useStore();
  return useMutation({ mutationFn: () => reopenFactFinder(factFinderId), onSuccess: store });
}

export function useDeleteFactFinder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteFactFinder(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

export function useUpdateTemplateScoring() {
  const invalidate = useInvalidateTemplates();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TemplateScoringUpdateRequest }) => updateTemplateScoring(id, payload),
    onSuccess: invalidate,
  });
}
