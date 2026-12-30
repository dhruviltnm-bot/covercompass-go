import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronDown, FileText, Gauge, Sparkles } from "lucide-react";
import { generateVri } from "@/api/endpoints/submissions";
import type { AIProvider } from "@/api/types";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Menu } from "@/components/Overlay";
import { PollingBanner } from "@/components/PollingBanner";
import { Select } from "@/components/Select";
import { Spinner } from "@/components/Spinner";
import { SectionTitle } from "@/components/Heading";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { useTemplates } from "@/features/fact-finder-autofill/useFactFinders";
import { useCreateRiskScore, useRescore, useRiskScores } from "@/features/risk-score/useRiskScores";
import { RISK_SCORING_PATH } from "@/features/risk-score/riskScoreModel";
import { RiskScoreSummary } from "@/features/submission-workspace/risk-scoring/RiskScoreSummary";
import {
  ReviewAnswersButton,
  RiskScoreAnswers,
  RiskScoreDecision,
  RiskScoringHeader,
} from "@/features/submission-workspace/risk-scoring/RiskScoreSections";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { reportQueryKey } from "@/features/submission-workspace/hooks/useReportWorkflow";
import { aiReviewsQueryKey } from "@/features/submission-workspace/hooks/useAiWorkflow";

export { ReviewAnswersButton };

/**
 * The placement desk's Risk Scoring step (2026-11-17; laid out like the live platform's Risk
 * Scoring screen on 2026-11-19). The submission's documents are read as the client's completed
 * fact finder and scored against one of the broker's own templates (Cover Compass Go scoring,
 * `lib/templateScoring.ts`, not the live platform's question set). On screen, as on the live one:
 * a header bar, the summary (gauge, total, band, the template's thresholds), "Top things to
 * resolve", then tabs (Questions by section, Ask the broker, Sources & method), the approval, and
 * Generate VRI. The same parts make up the Risk Scoring page (`RiskScoreSections.tsx`). Approving
 * the score produces the **Risk Report**; Generate VRI then releases the VRI analysis (or, on the
 * fleet rating engine path, creates the **VRI Report**).
 */
export function RiskScoringStep(props: {
  submissionId: string;
  /** Fleet rating engine path: Generate VRI also created the VRI report. */
  onReportCreated?: () => void;
  /** Generate VRI succeeded; the document path starts the analysis with this provider. */
  onVriReleased?: (provider: AIProvider) => void;
  /** Leaves Risk Scoring for the workflow's current step, once the VRI is released. */
  onContinue?: () => void;
}) {
  const { submissionId, onReportCreated, onVriReleased, onContinue } = props;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const showToast = useToast();
  const submissionQuery = useSubmission(submissionId);
  const riskScores = useRiskScores();
  const templatesQuery = useTemplates();
  const record = useMemo(
    () => riskScores.data?.items.find((r) => r.submission_id === submissionId),
    [riskScores.data, submissionId],
  );
  const templates = useMemo(() => templatesQuery.data?.items ?? [], [templatesQuery.data]);
  const [templateId, setTemplateId] = useState("");
  useEffect(() => {
    if (!templateId && templates.length) setTemplateId((templates.find((t) => t.is_default) ?? templates[0]).id);
  }, [templateId, templates]);

  const create = useCreateRiskScore();
  const rescore = useRescore(record?.id ?? "");
  const release = useMutation({
    mutationFn: () => generateVri(submissionId),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["submissions"] }),
        queryClient.invalidateQueries({ queryKey: reportQueryKey(submissionId) }),
        queryClient.invalidateQueries({ queryKey: aiReviewsQueryKey(submissionId) }),
      ]);
      if (result.report_created) onReportCreated?.();
      onVriReleased?.("bedrock");
    },
  });

  if (riskScores.isLoading || templatesQuery.isLoading || submissionQuery.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner label="Loading the risk score…" />
      </div>
    );
  }

  const vriReleased = Boolean(submissionQuery.data?.vri_unlocked_at);
  const result = record?.result ?? null;
  const approved = record?.status === "approved";

  return (
    <section className="flex flex-col gap-4">
      <Card id="risk-scoring" padded={false} className="scroll-mt-4 overflow-hidden">
        <RiskScoringHeader
          internal
          record={record}
          actions={
            record && (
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
                      onSelect: () =>
                        rescore.mutate(undefined, { onSuccess: (r) => showToast(`Rescored: ${r.result?.total ?? 0} points`) }),
                    },
                    {
                      key: "points",
                      label: "See or change the template's points",
                      onSelect: () => navigate(`/settings/templates/${record.template_id}/scoring`),
                    },
                    { key: "page", label: "Open the full risk score page", onSelect: () => navigate(`${RISK_SCORING_PATH}/${record.id}`) },
                  ]}
                />
              </>
            )
          }
        />

        {!record && (
          <div className="flex flex-col gap-3 px-5 py-4 md:px-6">
            {templates.length === 0 ? (
              <Alert tone="warning">
                Add a fact finder template in{" "}
                <Link to="/settings" className="font-semibold underline">
                  Settings
                </Link>{" "}
                before scoring this submission.
              </Alert>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="sm:w-80">
                  <Select
                    label="Score against"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    options={templates.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <Button
                  loading={create.isPending}
                  onClick={() =>
                    create.mutate({ client_id: null, submission_id: submissionId, template_id: templateId, fact_finder_id: null, documents: [] })
                  }
                >
                  Run risk scoring
                </Button>
              </div>
            )}
            <p className="text-body text-label-secondary">
              Run risk scoring to read the uploaded documents as the client&rsquo;s completed fact finder and score every answer
              against the broker&rsquo;s template. Penalty points: 0 is best.
            </p>
            {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Couldn't start the risk score.")}</Alert>}
          </div>
        )}

        {record?.status === "reading" && (
          <div className="px-5 py-4 md:px-6">
            <PollingBanner label="Reading the documents and scoring the risk…" hint={`Scoring against ${record.template_name}. This takes a few seconds.`} />
          </div>
        )}

        {rescore.error && (
          <div className="px-5 py-3 md:px-6">
            <Alert tone="danger">{getErrorMessage(rescore.error, "That didn't work.")}</Alert>
          </div>
        )}

        {record && result ? (
          <RiskScoreSummary record={record} action={<ReviewAnswersButton />} />
        ) : (
          <div className="border-t border-separator">
            <EmptyState
              icon={Gauge}
              title="Your risk score will appear here"
              description={
                record?.status === "reading"
                  ? "Once the documents have been read the results will show here."
                  : "Choose the template and run risk scoring."
              }
              className="py-12"
            />
          </div>
        )}
      </Card>

      {record && result && (
        <>
          <RiskScoreAnswers record={record} />
          <RiskScoreDecision
            record={record}
            approveNote="Approving produces the Risk Report and lets you generate the VRI."
            canReopen={!vriReleased}
            lockedNote="The VRI has been released, so the score can no longer be reopened."
          />
        </>
      )}

      {approved && (
        <Card className="flex flex-col gap-3">
          <SectionTitle icon={Sparkles} hue="plum">
            VRI (Very Rough Indication)
          </SectionTitle>
          {vriReleased ? (
            <>
              <p className="text-body text-label-secondary">The VRI has been released for this submission.</p>
              {onContinue && (
                <div>
                  <Button onClick={onContinue}>
                    Continue to the VRI <ArrowRight aria-hidden />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-body text-label-secondary">
                The risk score is approved. Generate the VRI to produce an early, non-binding price guide for the broker.
              </p>
              <div>
                <Button loading={release.isPending} onClick={() => release.mutate()}>
                  Generate VRI
                </Button>
              </div>
              {release.isError && <Alert tone="danger">{getErrorMessage(release.error, "Couldn't release the VRI.")}</Alert>}
            </>
          )}
        </Card>
      )}
    </section>
  );
}
