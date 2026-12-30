import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePollUntil } from "@/hooks/usePollUntil";
import { uploadFileToS3 } from "@/api/endpoints/documents";
import {
  createComparison,
  deleteComparison,
  getComparison,
  getComparisonReport,
  listComparisonDocuments,
  listComparisons,
  registerComparisonDocuments,
  runComparison,
} from "@/api/endpoints/factFinderComparisons";
import type {
  FactFinderComparison,
  FactFinderComparisonCreateRequest,
  FactFinderDocumentRole,
} from "@/api/types";
import { resolveSupportedContentType } from "@/lib/fileTypes";
import { ApiError } from "@/lib/errors";

/**
 * Fact Finder Checker hooks (2026-11-20, from the live platform, demo guide §6e). The placement
 * desk's only; the routes and sidebar item are gated the same way (router.tsx, AppShell.tsx).
 */

const ROOT = ["fact-finder-comparisons"] as const;
const listKey = [...ROOT, "list"] as const;
export const comparisonKey = (id: string) => [...ROOT, id] as const;
const documentsKey = (id: string) => [...ROOT, id, "documents"] as const;

export function useComparisonList() {
  return useQuery({
    queryKey: listKey,
    queryFn: () => listComparisons({ page: 1, page_size: 100 }),
  });
}

/** Polled every 3s while `processing` (the demo's run takes a few seconds; live's 1–3 minutes). */
export function useComparison(id: string) {
  return usePollUntil<FactFinderComparison>({
    queryKey: comparisonKey(id),
    queryFn: () => getComparison(id),
    isDone: (comparison) => comparison.status !== "processing",
    intervalMs: 3000,
  });
}

export function useComparisonDocuments(id: string) {
  return useQuery({ queryKey: documentsKey(id), queryFn: () => listComparisonDocuments(id) });
}

/**
 * The latest completed run's report, always fetched unfiltered (`category=all`) and filtered in the
 * browser: the guide says the full report is small. Keyed by run number, so it refetches by itself
 * when a run completes. During a re-run, `run_number` is still the previous run's, so the previous
 * report stays on screen, as the backend intends.
 */
export function useComparisonReport(comparison: FactFinderComparison | undefined) {
  const runNumber = comparison?.run_number ?? 0;
  return useQuery({
    queryKey: [...ROOT, comparison?.id, "report", runNumber, comparison?.completed_at],
    queryFn: () => getComparisonReport(comparison!.id),
    enabled: Boolean(comparison) && runNumber > 0,
  });
}

/** Registers the files, then uploads each one straight to S3 (same as submission documents, §6). */
async function uploadComparisonFiles(id: string, files: File[], role: FactFinderDocumentRole) {
  const { uploads } = await registerComparisonDocuments(id, {
    documents: files.map((file) => ({
      filename: file.name,
      content_type: resolveSupportedContentType(file) ?? (file.type || "application/octet-stream"),
      size_bytes: file.size,
      role,
    })),
  });
  await Promise.all(
    uploads.map((upload, i) => uploadFileToS3(upload.upload_url, upload.upload_fields, files[i])),
  );
}

/**
 * One step from the New comparison page (2026-11-06, project owner: upload once): create the
 * comparison, upload the Fact Finder as its `question_list`, then start the run. A failed upload
 * or run still opens the comparison, which says what went wrong and lets the user retry there.
 */
export function useCreateComparison() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payload,
      file,
    }: {
      payload: FactFinderComparisonCreateRequest;
      file: File;
    }) => {
      const comparison = await createComparison(payload);
      try {
        await uploadComparisonFiles(comparison.id, [file], "question_list");
      } catch (uploadError) {
        return { comparison, uploadError, runError: null };
      }
      try {
        await runComparison(comparison.id);
      } catch (runError) {
        if (!(runError instanceof ApiError && runError.isConflict)) {
          return { comparison, uploadError: null, runError };
        }
      }
      return { comparison, uploadError: null, runError: null };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
  });
}

/** Replaces the Fact Finder (`question_list`, one file, replaces the earlier one). */
export function useUploadComparisonFiles(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadComparisonFiles(id, [file], "question_list"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: documentsKey(id) }),
  });
}

/** Screen 3, against the chosen template. A 409 means it's already running, so it just starts polling again. */
export function useRunComparison(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (templateId?: string) => {
      try {
        return await runComparison(id, templateId);
      } catch (error) {
        if (error instanceof ApiError && error.isConflict) return null;
        throw error;
      }
    },
    onSuccess: (comparison) => {
      if (comparison) queryClient.setQueryData(comparisonKey(id), comparison);
      void queryClient.invalidateQueries({ queryKey: comparisonKey(id), exact: true });
      void queryClient.invalidateQueries({ queryKey: listKey });
    },
  });
}

export function useDeleteComparison() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteComparison(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
  });
}
