import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { SubmissionsBrowser } from "@/features/dashboard/SubmissionsBrowser";

/**
 * `/submissions` (2026-11-17): a broker's submissions to the placement desk, or, viewing as the
 * desk, every broker's. The same list, filter tiles and table either way.
 */
export default function SubmissionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isBroker = isBrokerOnly(useAuth());
  // Read once from router state, so the banner doesn't come back on a later visit.
  const [justSubmitted] = useState(
    () => Boolean((location.state as { brokerQuoteSubmitted?: boolean } | null)?.brokerQuoteSubmitted),
  );
  return (
    <AppShell title={isBroker ? "Placement Submissions" : "Submissions"}>
      <div className="flex flex-col gap-8">
        <PageHeader
          className="mb-0"
          title={isBroker ? "Placement Submissions" : "Submissions"}
          description={
            isBroker
              ? "Risks you've sent to the placement desk. They risk score each one and send you back a VRI (Very Rough Indication)."
              : "Every broker's submissions, with where each one stands and what happens next."
          }
          actions={
            <Button leadingIcon={<Plus aria-hidden />} onClick={() => navigate("/submissions/new-submission")}>
              New Submission
            </Button>
          }
        />
        {justSubmitted && (
          <Alert tone="success">
            Thank you. The placement desk will review your documents and send you back a VRI.
          </Alert>
        )}
        <SubmissionsBrowser />
      </div>
    </AppShell>
  );
}
