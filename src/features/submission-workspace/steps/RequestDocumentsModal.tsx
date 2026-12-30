import { useEffect, useState } from "react";
import { TextArea } from "@/components/TextArea";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { getErrorMessage } from "@/lib/errors";
import { useRequestAdditionalDocuments } from "@/features/submission-workspace/hooks/useSubmissionActions";

/**
 * "Request more documents" — a distinct action from declining a report (`DeclineReportModal`):
 * this asks for documents that were never uploaded at all, without rejecting the report itself.
 * Calls `POST /submissions/{id}/request-additional-documents` (CLAUDE.md §7) — its response has
 * no field for the reason text, so it isn't retrievable again after this call; the broker's
 * dashboard/workspace instead shows a generic "more documents requested" state (`workspaceSteps.ts`).
 */
export function RequestDocumentsModal({
  open,
  onClose,
  submissionId,
  initialReason = "",
}: {
  open: boolean;
  onClose: () => void;
  submissionId: string;
  /** Prefill, e.g. Risk Scoring's "Send to broker" outstanding questions — still editable. */
  initialReason?: string;
}) {
  const [reason, setReason] = useState(initialReason);
  const requestDocuments = useRequestAdditionalDocuments(submissionId);

  useEffect(() => {
    if (open) setReason(initialReason);
  }, [open, initialReason]);

  const handleClose = () => {
    setReason("");
    requestDocuments.reset();
    onClose();
  };

  const handleSubmit = async () => {
    try {
      await requestDocuments.mutateAsync(reason);
    } catch {
      return;
    }
    handleClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Request more documents">
      <div className="space-y-4">
        <p className="text-body text-label-secondary">
          Describe what's missing. The submission moves back to awaiting documents until the
          broker uploads them — the report itself isn't affected.
        </p>
        {requestDocuments.isError && (
          <Alert tone="danger">
            {getErrorMessage(requestDocuments.error, "Could not request more documents.")}
          </Alert>
        )}
        <TextArea
          label="What documents are still needed"
          hideLabel
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={5}
          placeholder="What documents are still needed?"
        />
        <ModalActions>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            loading={requestDocuments.isPending}
            disabled={reason.trim().length === 0}
            onClick={handleSubmit}
          >
            Request documents
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}
