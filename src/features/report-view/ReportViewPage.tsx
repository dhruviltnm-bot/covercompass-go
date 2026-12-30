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
 * Standalone "view published report" screen (linked from the dashboard's submissions list
 * and from PublishStep after publishing). Shows a draft report too if reached directly, but
 * only offers the PDF/print action once the report is actually published — printing a draft
 * as if it were final would misrepresent an unfinished report.
 */
export default function ReportViewPage() {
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

  // A Broker's report is the reduced Broker Report, not this internal Full Report — this single
  // guard covers every entry path (dashboard row, PublishStep's link, a typed URL).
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
        active="full"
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
            productLine={submissionQuery.data?.product_line}
          />
        </Card>
      )}
    </AppShell>
  );
}
