import { submissionName } from "@/lib/utils";
import { SentToCard } from "@/features/network/SentToCard";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { StatusPill } from "@/components/StatusPill";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Stepper } from "@/components/Stepper";
import { getErrorMessage } from "@/lib/errors";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { useDocuments } from "@/features/submission-workspace/hooks/useDocuments";
import { useAiReviews } from "@/features/submission-workspace/hooks/useAiWorkflow";
import { useSubmissionReport } from "@/features/submission-workspace/hooks/useReportWorkflow";
import {
  deriveCompletedSteps,
  deriveCurrentStep,
  getWorkspaceSteps,
  RISK_SCORING_WORKFLOW_STEPS,
  type WorkspaceStepKey,
} from "@/features/submission-workspace/workspaceSteps";
import { useRiskScores } from "@/features/risk-score/useRiskScores";
import { lastSubmissionList, rememberSubmissionList } from "@/lib/lastSubmissionList";
import {
  isRiskScoringOptional,
  isVriLocked,
  showsRiskScoringStep,
} from "@/features/submission-workspace/riskScoringGate";
import { UploadStep } from "@/features/submission-workspace/steps/UploadStep";
import { AnalyzeStep } from "@/features/submission-workspace/steps/AnalyzeStep";
import { ReviewStep } from "@/features/submission-workspace/steps/ReviewStep";
import { PublishStep } from "@/features/submission-workspace/steps/PublishStep";
import { ReviewAnswersButton, RiskScoringStep } from "@/features/submission-workspace/steps/RiskScoringStep";
import { RejectionFeedback } from "@/features/submission-workspace/RejectionFeedback";
import { ActivityPanelButton } from "@/features/submission-workspace/CommunicationThread";
import { WorkspaceLayout } from "@/features/submission-workspace/WorkspaceLayout";
import { deriveWorkspaceTurn } from "@/features/submission-workspace/whereItStands";
import { WhereItStands } from "@/components/Turn";
import { Callout } from "@/components/Content";
import { ArrowRight } from "lucide-react";
import type { AIProvider } from "@/api/types";

/**
 * The guided Upload → Analyze → Review & Approve → Publish workflow, as one continuous page
 * driven by real submission/AI-review/report state rather than a separately-tracked wizard step
 * (see workspaceSteps.ts). This is the design decision flagged in the approved plan: one screen
 * with a stepper, not five separate route loads, so the workflow is legible in a live demo.
 *
 * Deliberately product-line-agnostic — nothing here reads `product_line` — so it's reused by
 * both:
 * - every `product_line: "personal_motor"` submission (`SubmissionWorkspacePage.tsx`'s
 *   dispatcher renders this unconditionally for that product line — there's no alternative path)
 * - a `product_line: "haulage_fleet"` submission that chose the "Upload documents" entry method
 *   (`FleetWorkspacePage.tsx` renders this directly once that mode is chosen/detected — demo
 *   guide §6a's document-upload path, §7's "Frontend call count" note: this is still just one
 *   `retry` call + one poll loop even though the fleet worker makes two AI calls internally).
 *   `product_line: "haulage_fleet"` routes `POST .../ai-reviews/retry` to the fleet
 *   extraction+rating pipeline server-side (§7) — nothing here needs to know that.
 */
export function DocumentUploadWorkspace() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);

  const submissionQuery = useSubmission(submissionId ?? "");
  const documentsQuery = useDocuments(submissionId ?? "");
  const aiReviewsQuery = useAiReviews(submissionId ?? "", null);
  const reportQuery = useSubmissionReport(submissionId ?? "");

  // Risk Scoring workflow (2026-11-06): opened from the Risk Scoring Workspace, a fleet submission
  // shows only Upload → Risk Scoring → Risk score approved. Opened from anywhere else it keeps the
  // full VRI workflow. Generate VRI switches to the full workflow (see `onVriReleased` below).
  const [openedFromRiskWorkspace, setOpenedFromRiskWorkspace] = useState(
    () => !isBroker && lastSubmissionList(isBroker).to === "/risk-scoring",
  );
  const riskWorkflow = openedFromRiskWorkspace && showsRiskScoringStep(submissionQuery.data);
  // The submission's risk score (Cover Compass Go scoring). A broker's list never includes it.
  const riskScoresQuery = useRiskScores();
  const riskScoreApproved = Boolean(
    riskScoresQuery.data?.items.some((r) => r.submission_id === submissionId && r.status === "approved"),
  );

  // The real, backend-derived step (see workspaceSteps.ts) — computed unconditionally (with safe
  // fallbacks) so the hooks below can run in the same order every render, even while loading.
  const derivedStep = deriveCurrentStep({
    documents: documentsQuery.data ?? [],
    aiReviews: aiReviewsQuery.data ?? [],
    report: reportQuery.data ?? null,
    submissionStatus: submissionQuery.data?.status,
    vriLocked: isVriLocked(submissionQuery.data),
  });

  // Lets the user click back to an already-reached step to look at it, without losing or
  // overriding the real derived progress — reset to null whenever real progress advances, so a
  // stale back-view doesn't linger after the user does something that moves the workflow forward.
  const [viewedStep, setViewedStep] = useState<WorkspaceStepKey | null>(null);
  // Set by Generate VRI (Risk Scoring portal) when the next step is Run analysis: AnalyzeStep starts
  // the run itself on mount with this provider, so the button actually produces the VRI.
  const [autoRunProvider, setAutoRunProvider] = useState<AIProvider | null>(null);
  useEffect(() => {
    setViewedStep(null);
  }, [derivedStep]);

  const isLoading =
    submissionQuery.isLoading ||
    documentsQuery.isLoading ||
    aiReviewsQuery.isLoading ||
    reportQuery.isLoading;

  // Uploading a document that clears the virus scan makes `derivedStep` truthfully "analyze"
  // (or later) already — but jumping the visible screen there the instant that happens reads as
  // the app snatching control away mid-upload. Hold the display on "upload" until the user
  // explicitly clicks "Continue" (see `UploadStep`'s `onAdvance`), except when resuming a
  // submission that was already past "upload" on load (nothing to gate there).
  const [confirmedPastUpload, setConfirmedPastUpload] = useState(false);
  const hasInitializedGateRef = useRef(false);
  useEffect(() => {
    if (isLoading) return;
    if (!hasInitializedGateRef.current) {
      hasInitializedGateRef.current = true;
      if (derivedStep !== "upload") setConfirmedPastUpload(true);
    }
  }, [isLoading, derivedStep]);

  if (!submissionId) {
    return (
      <AppShell>
        <Alert tone="danger">No submission id in the URL.</Alert>
      </AppShell>
    );
  }

  const firstError =
    submissionQuery.error ?? documentsQuery.error ?? aiReviewsQuery.error ?? reportQuery.error;

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Spinner label="Loading submission…" />
        </div>
      </AppShell>
    );
  }

  if (firstError) {
    return (
      <AppShell>
        <Alert tone="danger">{getErrorMessage(firstError, "Could not load this submission.")}</Alert>
      </AppShell>
    );
  }

  // Analyze/Review/Publish aren't a Broker's to walk, ever — not just once a report has been
  // declined (confirmed 2026-08-12: Resume was previously still dropping a Broker into the full
  // internal workflow for any non-rejected submission). A Broker only ever sees their documents,
  // and can add or replace them on this same submission at any time.
  if (isBroker) {
    const report = reportQuery.data ?? null;
    // `isDeclined` MUST be checked before `documents_pending` below (fixed 2026-08-13,
    // decline-is-terminal change) — same "permanent flag that never clears" precedence bug
    // CLAUDE.md §7 already documents was fixed once for the dashboard's published/documents_pending
    // ordering: `documents_pending` never clears once set, so without this ordering a submission
    // that ever had documents requested earlier in its history would keep showing the stale
    // "documents requested" title/banner forever, masking a fresh decline instead of reflecting
    // it — the exact bug reported. Decline is now the workflow's other permanent end state, and
    // must win the same way publish would.
    const isDeclined = report?.status === "rejected";
    const needsMoreDocuments = !isDeclined && submissionQuery.data?.status === "documents_pending";
    const pageTitle = isDeclined
      ? "Submission declined"
      : needsMoreDocuments
        ? "More documents requested"
        : "Submission documents";
    return (
      <AppShell>
        <WorkspaceLayout
          submission={submissionQuery.data}
          fallbackTitle={pageTitle}
          badges={<StatusPill status={pageTitle} tone={isDeclined ? "danger" : needsMoreDocuments ? "warning" : "waiting"} />}
          whereItStands={
            <WhereItStands
              turn={deriveWorkspaceTurn({ step: "upload", report, submission: submissionQuery.data, isBroker: true })}
            />
          }
          headerAction={<ActivityPanelButton submissionId={submissionId} />}
        >
          {/* {needsMoreDocuments && (
            <Alert tone="warning">
              Additional documents requested for this submission — please upload
              them below.
            </Alert>
          )} */}
          {isDeclined ? (
            <>
              <Alert tone="danger">
                This submission has been declined. Its workflow has now ended — no further
                action is required from you.
              </Alert>
              <RejectionFeedback reportId={report!.id} />
            </>
          ) : (
            !needsMoreDocuments && (
              <Alert tone="info">
                The placement desk is reviewing this submission. You can add or update documents here
                at any time.
              </Alert>
            )
          )}
          {submissionQuery.data?.sent_to && <SentToCard sentTo={submissionQuery.data.sent_to} />}
          {!isDeclined && <UploadStep submissionId={submissionId} />}
        </WorkspaceLayout>
      </AppShell>
    );
  }

  // The real workflow step, held back to "upload" until the user confirms (see effect above).
  const gatedStep: WorkspaceStepKey = confirmedPastUpload ? derivedStep : "upload";
  const readyToLeaveUpload = !confirmedPastUpload && derivedStep !== "upload";

  // Risk Scoring (demo guide §6d) — Haulage Fleet in the Risk Scoring portal only; every other
  // submission/build gets the original four steps and none of the branches below.
  const includeRiskScoring = showsRiskScoringStep(submissionQuery.data);
  const steps = riskWorkflow
    ? RISK_SCORING_WORKFLOW_STEPS
    : getWorkspaceSteps({
        includeRiskScoring,
        riskScoringOptional: isRiskScoringOptional(submissionQuery.data),
      });

  // In the Risk Scoring workflow everything past Upload happens on the Risk Scoring screen, even
  // if a VRI was generated earlier and the full workflow has since moved on.
  const workflowStep: WorkspaceStepKey =
    riskWorkflow && gatedStep !== "upload" ? "risk_scoring" : gatedStep;

  let completedSteps: Set<string>;
  if (riskWorkflow) {
    completedSteps = new Set<string>();
    if (workflowStep !== "upload") completedSteps.add("upload");
    if (riskScoreApproved) {
      completedSteps.add("risk_scoring");
      completedSteps.add("risk_score_approved");
    }
  } else {
    completedSteps = deriveCompletedSteps(
      gatedStep,
      reportQuery.data ?? null,
      includeRiskScoring && Boolean(submissionQuery.data?.vri_unlocked_at),
    );
  }
  const reachableSteps = new Set(completedSteps);
  reachableSteps.add(workflowStep);
  if (includeRiskScoring && gatedStep !== "upload") reachableSteps.add("risk_scoring");
  // The final marker has no screen of its own.
  reachableSteps.delete("risk_score_approved");

  const displayStep = viewedStep ?? workflowStep;
  // Once the score is approved the whole Risk Scoring workflow reads as done: no step is "current"
  // (the stepper would otherwise draw Risk Scoring blue instead of green).
  const stepperCurrentKey =
    riskWorkflow && riskScoreApproved && displayStep === "risk_scoring" ? "" : displayStep;
  const isViewingPastStep = displayStep !== workflowStep;
  const displayStepLabel = steps.find((s) => s.key === workflowStep)?.label ?? "current step";
  // "Review answers" only when it's the desk's turn (2026-11-24), not while it's with the broker.
  const deskTurn = deriveWorkspaceTurn({
    step: riskWorkflow && riskScoreApproved ? "risk_score_approved" : workflowStep,
    report: reportQuery.data ?? null,
    submission: submissionQuery.data,
    isBroker: false,
  });

  return (
    <AppShell
      title={
        submissionQuery.data ? submissionName(submissionQuery.data.insured_company_name, submissionQuery.data.id) : undefined
      }
    >
      <WorkspaceLayout
        submission={submissionQuery.data}
        fallbackTitle="Untitled submission"
        whereItStands={
          <WhereItStands
            turn={deskTurn}
            action={
              isViewingPastStep ? (
                <Button size="sm" variant="tinted" onClick={() => setViewedStep(null)}>
                  Next: {displayStepLabel}
                </Button>
              ) : workflowStep === "risk_scoring" && deskTurn.kind === "you" ? (
                <ReviewAnswersButton />
              ) : undefined
            }
          />
        }
        stepper={
          <Stepper
            steps={steps}
            currentKey={stepperCurrentKey}
            completedKeys={completedSteps}
            reachableKeys={reachableSteps}
            onStepClick={(key) => setViewedStep(key as WorkspaceStepKey)}
          />
        }
        banner={
          submissionQuery.data?.status === "documents_pending" && (
            <Alert
              tone="warning"
              action={
                workflowStep !== "upload" ? (
                  <Button size="sm" variant="secondary" onClick={() => setViewedStep("upload")}>
                    Go to Upload
                  </Button>
                ) : undefined
              }
            >
              Additional documents have been requested for this submission.
            </Alert>
          )
        }
        headerAction={<ActivityPanelButton submissionId={submissionId} />}
      >
          {isViewingPastStep && (
            <Callout
              tone="accent"
              title="You're viewing a previous step"
              action={
                <Button size="sm" onClick={() => setViewedStep(null)}>
                  Continue to {displayStepLabel} <ArrowRight aria-hidden />
                </Button>
              }
            />
          )}

          {displayStep === "upload" && (
            <UploadStep
              submissionId={submissionId}
              readyToAdvance={readyToLeaveUpload}
              onAdvance={() => setConfirmedPastUpload(true)}
            />
          )}
          {displayStep === "risk_scoring" && (
            <RiskScoringStep
              submissionId={submissionId}
              onVriReleased={(provider: AIProvider) => {
                // Documents/reviews/report don't change with the decision, so this render's data
                // already says where the unlocked workflow goes next.
                const nextStep = deriveCurrentStep({
                  documents: documentsQuery.data ?? [],
                  aiReviews: aiReviewsQuery.data ?? [],
                  report: reportQuery.data ?? null,
                });
                if (nextStep === "analyze") setAutoRunProvider(provider);
                // The VRI belongs to the full submission workflow: leave the Risk Scoring
                // workflow so the next step (and the analysis it starts) is on screen, and point
                // the sidebar/back link at Submissions, since this one leaves the risk list.
                if (riskWorkflow) {
                  setOpenedFromRiskWorkspace(false);
                  rememberSubmissionList("/submissions");
                }
                setViewedStep(null);
              }}
              onContinue={() => setViewedStep(null)}
            />
          )}
          {displayStep === "analyze" && (
            <AnalyzeStep
              submissionId={submissionId}
              onAnalysisComplete={() => setViewedStep(null)}
              autoRunProvider={autoRunProvider}
              onAutoRunHandled={() => setAutoRunProvider(null)}
            />
          )}
          {displayStep === "review" && <ReviewStep submissionId={submissionId} />}
          {displayStep === "publish" && <PublishStep submissionId={submissionId} />}
      </WorkspaceLayout>
    </AppShell>
  );
}
