import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePollUntil } from "@/hooks/usePollUntil";
import { batchUploadDocuments, listDocuments, uploadFileToS3 } from "@/api/endpoints/documents";
import { resolveSupportedContentType } from "@/lib/fileTypes";
import type { Document, DocumentUploadRequestItem } from "@/api/types";

export const documentsQueryKey = (submissionId: string) =>
  ["submissions", submissionId, "documents"] as const;

/**
 * Poll target for virus_scan_status (demo guide §6/§12). Stops once every document has left
 * `pending` (or there are no documents at all, so the Upload step isn't stuck "polling" on an
 * empty list before the first upload).
 */
export function useDocuments(submissionId: string) {
  return usePollUntil<Document[]>({
    queryKey: documentsQueryKey(submissionId),
    queryFn: () => listDocuments(submissionId),
    isDone: (docs) => docs.every((d) => d.current_version.virus_scan_status !== "pending"),
  });
}

export interface UploadDocumentsInput {
  files: File[];
  /**
   * Applies to the whole batch, not per file (demo guide §6c, added 2026-08-19) — e.g. explaining
   * what's attached in reply to an underwriter's "request more documents". Creates one
   * `SubmissionComment` (`comment_type: additional_documents_response`) linked to every document
   * in this batch, visible on the communication thread (`CommunicationThread.tsx`).
   */
  comment?: string;
  /** The request comment (from `useSubmissionComments`) this upload answers, if any. */
  respondsToCommentId?: string;
}

/**
 * Two-step upload (demo guide §6): register metadata to get presigned S3 targets, then upload
 * every file's bytes directly to S3 (browser-to-S3, never through this backend).
 */
export function useUploadDocuments(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ files, comment, respondsToCommentId }: UploadDocumentsInput) => {
      // Browsers don't reliably report a MIME type matching the spec's enum (often blank, or
      // "application/octet-stream", for .rtf/.csv/.json/.xml in particular) — resolve from the
      // file extension instead, and reject anything unresolvable up front. The batch endpoint is
      // all-or-nothing, so previously a single bad content_type 422'd the whole upload.
      const unsupported = files.filter((file) => !resolveSupportedContentType(file));
      if (unsupported.length > 0) {
        throw new Error(
          `Unsupported file type: ${unsupported.map((f) => f.name).join(", ")}. ` +
            "Supported formats: PDF, Word, Excel, PowerPoint, CSV, TXT, RTF, XML, JSON, HTML.",
        );
      }

      const items: DocumentUploadRequestItem[] = files.map((file) => ({
        filename: file.name,
        content_type: resolveSupportedContentType(file)!,
        size_bytes: file.size,
      }));

      const response = await batchUploadDocuments(submissionId, {
        documents: items,
        comment: comment || undefined,
        responds_to_comment_id: respondsToCommentId,
      });

      await Promise.all(
        response.documents.map((entry, index) =>
          uploadFileToS3(entry.upload_url, entry.upload_fields, files[index]),
        ),
      );

      return response;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: documentsQueryKey(submissionId) });
      if (variables.comment) {
        queryClient.invalidateQueries({ queryKey: ["submissions", submissionId, "timeline"] });
        queryClient.invalidateQueries({ queryKey: ["submissions", submissionId, "comments"] });
      }
    },
  });
}
