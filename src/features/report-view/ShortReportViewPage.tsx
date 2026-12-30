import { useParams, Navigate, Link } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/Card";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { useSubmissionReport } from "@/features/submission-workspace/hooks/useReportWorkflow";
import { ReportDocument } from "@/features/submission-workspace/report/ReportDocument";
import { ReportViewTopBar } from "@/features/report-view/ReportViewTopBar";

/**
 * Condensed sibling of `ReportViewPage` — same data, same `ReportDocument`, just rendered with
 * `mode="short"` so only findings/checklist items that still need underwriter attention show up
 * (see `ReportDocument`/`StructuredSummarySections` doc comments). Not a Broker-facing screen —
 * a Broker never sees the internal Full Report either, so they're redirected to the client quote
 * the same way `ReportViewPage` already does.
 */
export default function ShortReportViewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const auth = useAuth();

  const submissionQuery = useSubmission(submissionId ?? "");
  const reportQuery = useSubmissionReport(submissionId ?? "");

  if (!submissionId) {
    return (
      <AppShell>
        <Alert tone="danger">No submission id in the URL.</Alert>
      </AppShell>
    );
  }

  if (isBrokerOnly(auth)) {
    return <Navigate to={`/submissions/${submissionId}/report/client-quote`} replace />;
  }

  const isLoading = submissionQuery.isLoading || reportQuery.isLoading;
  const firstError = submissionQuery.error ?? reportQuery.error;

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Spinner label="Loading report…" />
        </div>
      </AppShell>
    );
  }

  if (firstError) {
    return (
      <AppShell>
        <Alert tone="danger">{getErrorMessage(firstError, "Could not load this report.")}</Alert>
      </AppShell>
    );
  }

  const report = reportQuery.data;
  const isPublished = report?.status === "published" || report?.status === "locked";

  return (
    <AppShell>
      <ReportViewTopBar
        submissionId={submissionId}
        active="short"
        isBroker={false}
        isPublished={isPublished}
        onDownload={() => window.print()}
      />

      {!report && (
        <Card>
          <Alert tone="info">
            No report has been created for this submission yet.{" "}
            <Link className="font-medium underline" to={`/submissions/${submissionId}`}>
              Continue the workflow
            </Link>{" "}
            to run the analysis and select a report.
          </Alert>
        </Card>
      )}

      {report && !isPublished && (
        <Card className="mb-6">
          <Alert tone="warning">
            This report hasn't been published yet (status: {report.status}).{" "}
            <Link className="font-medium underline" to={`/submissions/${submissionId}`}>
              Continue the workflow
            </Link>{" "}
            to review, approve, and publish it before downloading a final PDF.
          </Alert>
        </Card>
      )}

      {report && (
        <Card>
          <ReportDocument
            report={report}
            submissionNotes={submissionQuery.data?.notes}
            mode="short"
            productLine={submissionQuery.data?.product_line}
          />
        </Card>
      )}
    </AppShell>
  );
}
