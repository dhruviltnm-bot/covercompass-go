import { useParams, Link } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/Card";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { useSubmissionReport } from "@/features/submission-workspace/hooks/useReportWorkflow";
import { ClientQuoteDocument } from "@/features/submission-workspace/report/ClientQuoteDocument";
import { ReportViewTopBar } from "@/features/report-view/ReportViewTopBar";

/**
 * Client/broker-facing quote preview, reached from `ReportViewPage`'s "Generate Client Quote"
 * button (non-Broker) or its Broker auto-redirect (every Broker viewing "their" report lands
 * here, never on the internal `ReportDocument`). Reuses the exact same `useSubmissionReport`
 * query as the full report view — no new endpoint, no duplicated data-fetching logic — and
 * renders it through `ClientQuoteDocument` instead of `ReportDocument`.
 *
 * Publish gate differs by role, unlike `ReportViewPage`'s (where only the PDF/print action is
 * gated, not the on-screen render — internal roles are meant to see the draft while reviewing
 * it). A Broker only ever sees this page, never the internal review screens, so gating just the
 * print button isn't enough for them — the content itself must stay hidden until published,
 * otherwise unapproved/unfinalised report content leaks to the one audience outside underwriting
 * (fixed 2026-08-13, reported by the project owner: a Broker could see the full quote content
 * pre-publish, with only a non-blocking warning banner above it).
 */
export default function ClientQuoteViewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);

  const submissionQuery = useSubmission(submissionId ?? "");
  const reportQuery = useSubmissionReport(submissionId ?? "");

  if (!submissionId) {
    return (
      <AppShell>
        <Alert tone="danger">No submission id in the URL.</Alert>
      </AppShell>
    );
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
        active="client-quote"
        isBroker={isBroker}
        brokerLabel="Broker Report"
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

      {report && !isPublished && isBroker && (
        <Card className="mb-6">
          <Alert tone="warning">
            This report hasn't been published yet. It'll appear here once the placement desk
            publishes it.
          </Alert>
        </Card>
      )}

      {report && !isPublished && !isBroker && (
        <Card className="mb-6">
          <Alert tone="warning">
            This report hasn't been published yet (status: {report.status}).{" "}
            <Link className="font-medium underline" to={`/submissions/${submissionId}`}>
              Continue the workflow
            </Link>{" "}
            to review, approve, and publish it before generating a client quote.
          </Alert>
        </Card>
      )}

      {report && (!isBroker || isPublished) && (
        <Card>
          <ClientQuoteDocument
            report={report}
            submissionCreatedAt={submissionQuery.data?.created_at}
            brokerName={submissionQuery.data?.broker_name}
            brokerageName={submissionQuery.data?.brokerage_name}
          />
        </Card>
      )}
    </AppShell>
  );
}
