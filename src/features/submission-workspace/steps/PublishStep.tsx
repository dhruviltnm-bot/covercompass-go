import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { StatusPill } from "@/components/StatusPill";
import { Spinner } from "@/components/Spinner";
import { Modal } from "@/components/Modal";
import { Callout } from "@/components/Content";
import { ConfirmationPage } from "@/components/Feedback";
import { SectionTitle } from "@/components/Heading";
import { Eye, Send } from "lucide-react";
import { getErrorMessage } from "@/lib/errors";
import {
  usePublishReport,
  useSubmissionReport,
} from "@/features/submission-workspace/hooks/useReportWorkflow";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { ReportDocument } from "@/features/submission-workspace/report/ReportDocument";

/**
 * Demo guide §11: publishing is the final, terminal step — the report is permanently locked.
 * Per ADR-0004 (2026-07-29), publishing no longer changes who can *see* the report — a Broker
 * already has access to their own submission's report before publish too (the prior "Broker may
 * only view once published" restriction was removed) — it only locks it against further edits.
 */
export function PublishStep({ submissionId }: { submissionId: string }) {
  const reportQuery = useSubmissionReport(submissionId);
  const submissionQuery = useSubmission(submissionId);
  const publish = usePublishReport(submissionId);
  const navigate = useNavigate();
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const report = reportQuery.data;

  if (reportQuery.isLoading || !report) {
    return (
      <Card>
        <Spinner label="Loading report…" />
      </Card>
    );
  }

  const isPublished = report.status === "published" || report.status === "locked";

  return (
    <Card className="flex flex-col gap-4 md:p-6">
      <SectionTitle
        icon={Send}
        tone={isPublished ? "green" : "accent"}
        trailing={
          <div className="flex items-center gap-2">
            <StatusPill status={report.status} />
            <Button variant="tinted" size="sm" leadingIcon={<Eye aria-hidden />} onClick={() => setIsPreviewOpen(true)}>
              Preview
            </Button>
          </div>
        }
      >
        Publish VRI report
      </SectionTitle>

      {publish.isError && (
        <Alert tone="danger">{getErrorMessage(publish.error, "Could not publish this report.")}</Alert>
      )}

      {isPublished ? (
        <ConfirmationPage
          className="py-8"
          title="Report published"
          body={`Published as version ${report.published_version_number}. The report is now permanently locked against further edits.`}
          action={
            <Button onClick={() => navigate(`/submissions/${submissionId}/report`)}>
              View published VRI report
            </Button>
          }
        />
      ) : (
        <>
          <Callout tone="orange" title="Publishing is final">
            The report has been approved. Publishing locks it — no further edits, re-selection, or
            re-approval will be possible.
          </Callout>
          <div className="flex justify-end border-t border-separator pt-4">
            <Button loading={publish.isPending} onClick={() => publish.mutate(report.id)}>
              Publish report
            </Button>
          </div>
        </>
      )}

      <Modal
        open={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title="VRI report preview"
        size="xl"
      >
        <ReportDocument report={report} submissionNotes={submissionQuery.data?.notes} />
      </Modal>
    </Card>
  );
}
