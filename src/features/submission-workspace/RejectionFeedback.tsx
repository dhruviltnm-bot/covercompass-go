import { Card } from "@/components/Card";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { StatusPill } from "@/components/StatusPill";
import { formatDateTime } from "@/lib/utils";
import { useReportApprovals } from "@/features/submission-workspace/hooks/useReportWorkflow";

/**
 * A report's approve/reject decision history, oldest → newest, most recent emphasised —
 * `GET /reports/{id}/approvals` (added 2026-08-12) is the authoritative, durably-retrievable
 * source for a decline's reason (`Approval.comments`), unlike the reject call's own response,
 * which is only ever seen once by whoever called it.
 */
export function RejectionFeedback({ reportId }: { reportId: string }) {
  const approvalsQuery = useReportApprovals(reportId);
  const approvals = approvalsQuery.data ?? [];

  if (approvalsQuery.isLoading) {
    return (
      <Card>
        <Spinner label="Loading feedback…" />
      </Card>
    );
  }

  if (approvals.length === 0) {
    return (
      <Card>
        <EmptyState title="No feedback recorded yet" />
      </Card>
    );
  }

  const sorted = [...approvals].sort(
    (a, b) => new Date(a.decided_at).getTime() - new Date(b.decided_at).getTime(),
  );
  const [latest, ...earlier] = [...sorted].reverse();

  return (
    <Card className="space-y-4">
      <div>
        <div className="mb-1 flex items-center gap-2">
          <p className="text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Latest feedback
          </p>
          <StatusPill status={latest.decision} />
        </div>
        {latest.comments && <p className="text-body text-label">{latest.comments}</p>}
        <p className="mt-1 text-footnote text-label-tertiary">
          {formatDateTime(latest.decided_at)}
        </p>
      </div>

      {earlier.length > 0 && (
        <div className="space-y-3 border-t border-separator pt-4">
          {earlier.map((approval) => (
            <div key={approval.id}>
              <div className="mb-1 flex items-center gap-2">
                <StatusPill status={approval.decision} />
              </div>
              {approval.comments && (
                <p className="text-body text-label-secondary">{approval.comments}</p>
              )}
              <p className="mt-1 text-footnote text-label-tertiary">
                {formatDateTime(approval.decided_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
