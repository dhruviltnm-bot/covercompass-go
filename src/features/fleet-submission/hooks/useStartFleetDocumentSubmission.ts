import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSubmission } from "@/api/endpoints/submissions";
import { batchUploadDocuments, uploadFileToS3 } from "@/api/endpoints/documents";
import { resolveSupportedContentType } from "@/lib/fileTypes";
import type { DocumentUploadRequestItem, Submission, SubmissionAudience } from "@/api/types";

/**
 * The "Upload documents" entry method (demo guide §6a) for a Haulage Fleet submission — same
 * "don't create until there's something real to attach" rule `useStartSubmission` applies to the
 * personal-lines flow, applied here too: previously "Get New Quote" on the dashboard created a
 * `haulage_fleet` submission immediately on click, before the user had even picked an entry
 * method, let alone a file — leaving a permanent 0-document row behind for anyone who navigated
 * away. Now the submission (and its documents) are only created once the user has picked this
 * entry method and at least one file, and confirmed (see `NewFleetSubmissionPage`).
 */
export function useStartFleetDocumentSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (args: {
      files: File[];
      notes?: string;
      insuredCompanyName?: string;
      insuredCompanyNumber?: string;
      brokerId?: string;
      brokerContactId?: string;
      sendTo?: SubmissionAudience;
      /** With "everyone": the insurers picked on Cover Compass. */
      insurerIds?: string[];
    }): Promise<Submission> => {
      const {
        files,
        notes,
        insuredCompanyName,
        insuredCompanyNumber,
        brokerId,
        brokerContactId,
        sendTo,
        insurerIds,
      } = args;

      // See useDocuments.ts's useUploadDocuments — same reasoning: browsers don't reliably report
      // a MIME type matching the spec's enum, so resolve from the file extension and reject
      // anything unresolvable up front rather than letting the all-or-nothing batch 422.
      const unsupported = files.filter((file) => !resolveSupportedContentType(file));
      if (unsupported.length > 0) {
        throw new Error(
          `Unsupported file type: ${unsupported.map((f) => f.name).join(", ")}. ` +
            "Supported formats: PDF, Word, Excel, PowerPoint, CSV, TXT, RTF, XML, JSON, HTML.",
        );
      }

      const submission = await createSubmission(
        notes,
        "haulage_fleet",
        insuredCompanyName,
        insuredCompanyNumber,
        brokerId,
        brokerContactId,
        sendTo,
        insurerIds,
      );

      const items: DocumentUploadRequestItem[] = files.map((file) => ({
        filename: file.name,
        content_type: resolveSupportedContentType(file)!,
        size_bytes: file.size,
      }));

      const response = await batchUploadDocuments(submission.id, { documents: items });
      await Promise.all(
        response.documents.map((entry, index) =>
          uploadFileToS3(entry.upload_url, entry.upload_fields, files[index]),
        ),
      );

      return submission;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}
