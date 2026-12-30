import { useState } from "react";
import { TextArea } from "@/components/TextArea";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { getErrorMessage } from "@/lib/errors";
import { useRejectReport } from "@/features/submission-workspace/hooks/useReportWorkflow";

/**
 * Decline a report — a distinct action from "Request more documents" (`RequestDocumentsModal`,
 * which asks for documents that were never uploaded, without touching the report). Declining
 * rejects the report itself and sends it back for rework. The reason is sent as the reject call's
 * own `comments` field, durably retrievable afterwards via `GET /reports/{id}/approvals` (added
 * 2026-08-12, Broker workflow review) — the authoritative source for "why was this declined",
 * readable by the submission's own Broker checking back later (see `RejectionFeedback.tsx`).
 */
export function DeclineReportModal({
  open,
  onClose,
  reportId,
  submissionId,
}: {
  open: boolean;
  onClose: () => void;
  reportId: string;
  submissionId: string;
}) {
  const [reason, setReason] = useState("");
  const reject = useRejectReport(submissionId);

  const handleClose = () => {
    setReason("");
    reject.reset();
    onClose();
  };

  const handleSubmit = async () => {
    try {
      await reject.mutateAsync({ reportId, payload: { comments: reason } });
    } catch {
      return;
    }
    handleClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Decline this report">
      <div className="space-y-4">
        <p className="text-body text-label-secondary">
          Explain why this report is being declined and what needs to change before it can be
          approved. This will be visible to the broker who submitted this quote.
        </p>
        {reject.isError && (
          <Alert tone="danger">{getErrorMessage(reject.error, "Could not decline this report.")}</Alert>
        )}
        <TextArea
          label="What needs to change before this can be approved"
          hideLabel
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={5}
          placeholder="What needs to change before this can be approved?"
        />
        <ModalActions>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            loading={reject.isPending}
            disabled={reason.trim().length === 0}
            onClick={handleSubmit}
          >
            Decline report
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}
