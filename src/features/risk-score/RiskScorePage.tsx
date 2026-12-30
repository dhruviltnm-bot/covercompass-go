import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, FileText, Gauge } from "lucide-react";
import type { RiskScoreRecord } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PollingBanner } from "@/components/PollingBanner";
import { Menu } from "@/components/Overlay";
import { Modal, ModalActions } from "@/components/Modal";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { useDeleteRiskScore, useRescore, useRiskScore } from "@/features/risk-score/useRiskScores";
import { RISK_SCORING_PATH, sourceLabel } from "@/features/risk-score/riskScoreModel";
import { RiskScoreSummary } from "@/features/submission-workspace/risk-scoring/RiskScoreSummary";
import {
  ReviewAnswersButton,
  RiskScoreAnswers,
  RiskScoreDecision,
  RiskScoringHeader,
} from "@/features/submission-workspace/risk-scoring/RiskScoreSections";

/** Where "Back" (and a deleted score) goes: the submission it belongs to, or the client's list. */
function backPath(record: RiskScoreRecord | undefined): string {
  if (record?.submission_id) return `/submissions/${record.submission_id}`;
  if (record?.client_id) return `${RISK_SCORING_PATH}?client=${record.client_id}`;
  return RISK_SCORING_PATH;
}

/**
 * `/risk-scoring/:riskScoreId` (2026-11-12; laid out like the placement desk's Risk Scoring step on
 * 2026-11-19, from the same parts in `RiskScoreSections.tsx`): one client's fact finder scored
 * against a template. A header bar, the summary (gauge, total, band, the template's thresholds),
 * "Top things to resolve", the tabs (Questions by section, Ask the client, Sources & method), then
 * the approval. The broker fills any gaps (it rescores straight away), then approves the score.
 */
export default function RiskScorePage() {
  const { riskScoreId = "" } = useParams();
  const query = useRiskScore(riskScoreId);
  const record = query.data;

  return (
    <AppShell title={record?.client_name ?? "Risk score"}>
      <div className="flex flex-col gap-4">
        <Link
          to={backPath(record)}
          className="inline-flex w-fit items-center gap-1.5 text-footnote font-medium text-label-secondary hover:text-label"
        >
          <ArrowLeft className="size-4" aria-hidden /> {record?.submission_id ? "Back to the submission" : "Risk Scoring"}
        </Link>
        {query.isLoading && <Spinner label="Loading the risk score…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load this risk score.")}</Alert>}
        {record && <RiskScoreView record={record} />}
      </div>
    </AppShell>
  );
}

function RiskScoreView({ record }: { record: RiskScoreRecord }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const rescore = useRescore(record.id);
  const remove = useDeleteRiskScore();
  const [deleting, setDeleting] = useState(false);
  const result = record.result;
  const approved = record.status === "approved";

  return (
    <>
      <PageTitle
        title={record.client_name}
        description={
          <>
            {sourceLabel(record)} · Started {formatDate(record.created_at)}
          </>
        }
      />

      <Card id="risk-scoring" padded={false} className="scroll-mt-4 overflow-hidden">
        <RiskScoringHeader
          internal={Boolean(record.submission_id)}
          record={record}
          actions={
            <>
              {approved && (
                <Button asChild size="sm" variant="secondary" leadingIcon={<FileText aria-hidden />}>
                  <Link to={`${RISK_SCORING_PATH}/${record.id}/report`}>Risk Report</Link>
                </Button>
              )}
              <Menu
                trigger={
                  <Button size="sm" variant="secondary">
                    Re-run <ChevronDown aria-hidden />
                  </Button>
                }
                items={[
                  {
                    key: "rescore",
                    label: approved ? "Rescore (reopen the score first)" : "Rescore with the template's latest points",
                    disabled: approved,
                    onSelect: () => rescore.mutate(undefined, { onSuccess: (r) => showToast(`Rescored: ${r.result?.total ?? 0} points`) }),
                  },
                  { key: "points", label: "See or change the template's points", onSelect: () => navigate(`/settings/templates/${record.template_id}/scoring`) },
                  { key: "delete", label: "Delete risk score", destructive: true, onSelect: () => setDeleting(true) },
                ]}
              />
            </>
          }
        />

        {record.status === "reading" && (
          <div className="px-5 py-4 md:px-6">
            <PollingBanner
              label={`Reading ${record.source.documents[0]?.name ?? "the fact finder"} and scoring each answer…`}
              hint={`Scoring against ${record.template_name}. This takes a few seconds.`}
            />
          </div>
        )}

        {rescore.error && (
          <div className="px-5 py-3 md:px-6">
            <Alert tone="danger">{getErrorMessage(rescore.error, "That didn't work.")}</Alert>
          </div>
        )}

        {result ? (
          <RiskScoreSummary record={record} action={<ReviewAnswersButton />} />
        ) : (
          <div className="border-t border-separator">
            <EmptyState
              icon={Gauge}
              title="Your risk score will appear here"
              description="Once the fact finder has been read the results will show here."
              className="py-12"
            />
          </div>
        )}
      </Card>

      {result && (
        <>
          <RiskScoreAnswers record={record} />
          <RiskScoreDecision record={record} approveNote="Approving produces the Risk Report." />
        </>
      )}

      <Modal open={deleting} onClose={() => setDeleting(false)} title="Delete this risk score?">
        <div className="flex flex-col gap-4">
          <p className="text-body text-label-secondary">
            The score for <strong className="text-label">{record.client_name}</strong> is removed. The client and their fact finders are kept.
          </p>
          {remove.isError && <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the risk score.")}</Alert>}
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(record.id, {
                  onSuccess: () => {
                    showToast("Risk score deleted");
                    navigate(backPath(record));
                  },
                })
              }
            >
              Delete risk score
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </>
  );
}
