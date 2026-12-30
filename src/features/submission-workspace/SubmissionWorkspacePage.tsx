import { useParams } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { DocumentUploadWorkspace } from "@/features/submission-workspace/DocumentUploadWorkspace";
import FleetWorkspacePage from "@/features/fleet-submission/FleetWorkspacePage";

/**
 * `/submissions/:submissionId` dispatcher: one canonical submission URL regardless of
 * `product_line` (demo guide §6a added a second product line, Haulage Fleet, distinct from the
 * personal-lines flow every other screen in this repo was built for). Resolves the submission
 * once here just to read `product_line`, then hands off entirely to one of the two real workspace
 * components — each fetches the submission again itself (same query key, so this is a cache hit,
 * not a second network call) and owns its own steps/hooks from there.
 *
 * Every `personal_motor` submission goes straight to `DocumentUploadWorkspace` (its only path).
 * A `haulage_fleet` submission goes to `FleetWorkspacePage`, which itself offers a choice of two
 * entry methods — manual data entry, or delegating right back to this same
 * `DocumentUploadWorkspace` for the document-upload path (demo guide §6a's "two ways to get
 * vehicle/claims data onto a fleet submission").
 */
export default function SubmissionWorkspacePage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const submissionQuery = useSubmission(submissionId ?? "");

  if (!submissionId) {
    return (
      <AppShell>
        <Alert tone="danger">No submission id in the URL.</Alert>
      </AppShell>
    );
  }

  if (submissionQuery.isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Spinner label="Loading submission…" />
        </div>
      </AppShell>
    );
  }

  if (submissionQuery.isError) {
    return (
      <AppShell>
        <Alert tone="danger">
          {getErrorMessage(submissionQuery.error, "Could not load this submission.")}
        </Alert>
      </AppShell>
    );
  }

  if (submissionQuery.data?.product_line === "haulage_fleet") {
    return <FleetWorkspacePage />;
  }

  return <DocumentUploadWorkspace />;
}
