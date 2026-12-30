import { useState } from "react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { FileDropzone } from "@/components/FileDropzone";
import { StatusPill } from "@/components/StatusPill";
import { PollingBanner } from "@/components/PollingBanner";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { TextArea } from "@/components/TextArea";
import { Callout } from "@/components/Content";
import { SectionTitle } from "@/components/Heading";
import { UploadList } from "@/components/UploadList";
import { ArrowRight, Paperclip } from "lucide-react";
import { formatBytes } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { useDocuments, useUploadDocuments } from "@/features/submission-workspace/hooks/useDocuments";
import {
  latestDocumentRequestComment,
  useSubmissionComments,
} from "@/features/submission-workspace/hooks/useCommunicationThread";

export function UploadStep({
  submissionId,
  readyToAdvance = false,
  onAdvance,
}: {
  submissionId: string;
  /** True once every uploaded document has cleared its virus scan and is ready for analysis —
   * the workspace page holds the visible step on "upload" until the user clicks the button below,
   * rather than snatching the screen away to "analyze" the instant scanning finishes. */
  readyToAdvance?: boolean;
  onAdvance?: () => void;
}) {
  const documentsQuery = useDocuments(submissionId);
  const upload = useUploadDocuments(submissionId);
  const commentsQuery = useSubmissionComments(submissionId);
  const [note, setNote] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);

  const documents = documentsQuery.data ?? [];
  const anyPending = documents.some((d) => d.current_version.virus_scan_status === "pending");
  const anyInfected = documents.some((d) => d.current_version.virus_scan_status === "infected");

  // Whenever an underwriter has asked for something, auto-link this batch's note to that request
  // (demo guide §6c) so it threads correctly on the communication timeline — there's only ever
  // one live request at a time in this app's flow, so this is unambiguous without a manual picker.
  const openRequest = latestDocumentRequestComment(commentsQuery.data);

  const handleFilesSelected = (files: File[]) => {
    setPendingFiles(files);
    upload.mutate(
      { files, comment: note.trim() || undefined, respondsToCommentId: openRequest?.id },
      { onSuccess: () => setNote("") },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Two columns from `lg`: the drop zone and note on the left, the files already uploaded on
          the right, in the reference project's documents layout (`placement/DocumentsPage`). */}
      <Card className="flex flex-col gap-5 md:p-6">
        <SectionTitle
          icon={Paperclip}
          trailing={
            documents.length > 0 ? (
              <StatusPill
                status={null}
                tone="info"
                label={`${documents.length} file${documents.length === 1 ? "" : "s"} uploaded`}
              />
            ) : undefined
          }
        >
          Upload documents
        </SectionTitle>
        <p className="-mt-2 text-body text-label-secondary">
          Upload 1–20 files. Files are scanned for viruses before analysis can run.
        </p>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col gap-4">
            {upload.isError && (
              <Alert
                tone="danger"
                title="Upload failed"
                action={
                  pendingFiles ? (
                    <Button size="sm" variant="secondary" onClick={() => handleFilesSelected(pendingFiles)}>
                      Try again
                    </Button>
                  ) : undefined
                }
              >
                {getErrorMessage(upload.error, "Upload failed.")}
              </Alert>
            )}

            {openRequest && (
              <Alert tone="warning" title="Additional documents requested">
                "{openRequest.comment}"
              </Alert>
            )}

            <FileDropzone disabled={upload.isPending} onFilesSelected={handleFilesSelected} />
            {upload.isPending && <Spinner label="Uploading…" />}

            <TextArea
              id="upload-note"
              label={openRequest ? "Note (reply to the request above)" : "Note (optional)"}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Add a message about what you're attaching — sent with the next upload"
              disabled={upload.isPending}
              className="resize-none"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="text-footnote font-semibold uppercase text-label">Uploaded files</h3>
            {documentsQuery.isLoading ? (
              <Spinner label="Loading documents…" />
            ) : documents.length === 0 ? (
              <div className="flex min-h-[8rem] flex-1 items-center justify-center rounded-card border border-dashed border-separator px-4 text-center text-callout text-label-secondary">
                Nothing uploaded yet — files appear here with their scan status.
              </div>
            ) : (
              <UploadList
                label="Uploaded files"
                items={documents.map((doc) => ({
                  id: doc.id,
                  name: doc.current_version.original_filename,
                  meta: `${fileKind(doc.current_version.original_filename)} · ${formatBytes(doc.current_version.size_bytes)}`,
                  action: <StatusPill status={doc.current_version.virus_scan_status} />,
                }))}
              />
            )}
          </div>
        </div>
      </Card>

      {anyPending && <PollingBanner label="Scanning uploaded files for viruses…" />}
      {anyInfected && (
        <Alert tone="danger">
          One or more files were flagged as infected and can't be used. Remove them and upload a
          clean replacement to continue.
        </Alert>
      )}

      {readyToAdvance && (
        <Callout
          tone="green"
          title="All files are ready"
          action={
            <Button onClick={onAdvance}>
              Continue to analysis <ArrowRight aria-hidden />
            </Button>
          }
        >
          Every file passed its scan. Add more files above, or continue when you're ready.
        </Callout>
      )}
    </div>
  );
}

const FILE_KINDS: Record<string, string> = {
  pdf: "PDF",
  doc: "Word",
  docx: "Word",
  xls: "Excel",
  xlsx: "Excel",
  csv: "CSV",
  ppt: "PowerPoint",
  pptx: "PowerPoint",
};

/** A readable file kind from the extension, shown under the file name. */
function fileKind(filename: string): string {
  const extension = filename.includes(".") ? (filename.split(".").pop() ?? "").toLowerCase() : "";
  return FILE_KINDS[extension] ?? (extension.toUpperCase() || "File");
}
