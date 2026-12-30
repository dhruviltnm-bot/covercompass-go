import { submissionName } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { WorkspaceLayout } from "@/features/submission-workspace/WorkspaceLayout";
import { deriveWorkspaceTurn } from "@/features/submission-workspace/whereItStands";
import { WhereItStands } from "@/components/Turn";
import { Callout } from "@/components/Content";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Stepper } from "@/components/Stepper";
import { getErrorMessage } from "@/lib/errors";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { useSubmissionReport } from "@/features/submission-workspace/hooks/useReportWorkflow";
import { useDocuments } from "@/features/submission-workspace/hooks/useDocuments";
import { DocumentUploadWorkspace } from "@/features/submission-workspace/DocumentUploadWorkspace";
import { useVehicles } from "@/features/fleet-submission/hooks/useVehicles";
import { useClaimsExperiencePeriods } from "@/features/fleet-submission/hooks/useClaimsExperiencePeriods";
import { useLatestFleetRatingCalculation } from "@/features/fleet-submission/hooks/useFleetRatingCalculation";
import {
  getFleetWorkspaceSteps,
  deriveCompletedFleetSteps,
  deriveFleetEntryMode,
  deriveInitialFleetStep,
  type FleetEntryMode,
  type FleetWorkspaceStepKey,
} from "@/features/fleet-submission/fleetWorkspaceSteps";
import { ChooseEntryMethodStep } from "@/features/fleet-submission/steps/ChooseEntryMethodStep";
import { VehicleScheduleStep } from "@/features/fleet-submission/steps/VehicleScheduleStep";
import { ClaimsExperienceStep } from "@/features/fleet-submission/steps/ClaimsExperienceStep";
import { CalculatePreviewStep } from "@/features/fleet-submission/steps/CalculatePreviewStep";
import { ReviewStep } from "@/features/submission-workspace/steps/ReviewStep";
import { PublishStep } from "@/features/submission-workspace/steps/PublishStep";
import { ReviewAnswersButton, RiskScoringStep } from "@/features/submission-workspace/steps/RiskScoringStep";
import {
  isRiskScoringOptional,
  isVriLocked,
  showsRiskScoringStep,
} from "@/features/submission-workspace/riskScoringGate";

/**
 * Haulage Fleet workspace (demo guide §6a/§6b) — offers both ways onto a fleet submission's
 * report:
 * - **Manual entry**: Vehicle Schedule → Claims Experience → Calculate & Preview → Review &
 *   Approve → Publish, built entirely in this file/folder. The last two steps are the exact same
 *   `ReviewStep`/`PublishStep` components the personal-lines flow uses (§6b: "identical to
 *   §8–§11, no fleet-specific differences") — everything fleet-specific happens before a `Report`
 *   exists.
 * - **Document upload**: delegated wholesale to `DocumentUploadWorkspace` — functionally
 *   identical to the personal-lines flow (Upload → Analyze → Review → Publish), just routed to
 *   the fleet extraction+rating pipeline server-side once `retry` is called (§7's "Frontend call
 *   count" note: still one `retry` call and one poll loop from here, even though the fleet worker
 *   makes two AI calls internally).
 *
 * Which path a submission is on isn't an API field — `fleetWorkspaceSteps.ts`'s
 * `deriveFleetEntryMode` infers it from real data once either path has produced anything;
 * `ChooseEntryMethodStep` is only shown for a submission with no fleet data of any kind yet.
 */
export default function FleetWorkspacePage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const location = useLocation();
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);

  const submissionQuery = useSubmission(submissionId ?? "");
  const vehiclesQuery = useVehicles(submissionId ?? "");
  const ccePeriodsQuery = useClaimsExperiencePeriods(submissionId ?? "");
  const latestCalculationQuery = useLatestFleetRatingCalculation(submissionId ?? "");
  const documentsQuery = useDocuments(submissionId ?? "");
  const reportQuery = useSubmissionReport(submissionId ?? "");

  const isLoading =
    submissionQuery.isLoading ||
    vehiclesQuery.isLoading ||
    ccePeriodsQuery.isLoading ||
    latestCalculationQuery.isLoading ||
    documentsQuery.isLoading ||
    reportQuery.isLoading;

  // Real data wins over a locally-chosen mode the instant any exists — this is a resume, not an
  // override, of whatever the user already picked on a previous visit.
  const derivedEntryMode = deriveFleetEntryMode({
    vehicles: vehiclesQuery.data ?? [],
    ccePeriods: ccePeriodsQuery.data ?? [],
    latestCalculation: latestCalculationQuery.data ?? null,
    documents: documentsQuery.data ?? [],
  });
  // Seeded from `NewFleetSubmissionPage`'s navigation `state` when the user just created this
  // submission by choosing "Enter details manually" — avoids asking the same question again the
  // instant they land here, before any real vehicle/CCE data exists yet to derive it from.
  const seededEntryMode =
    (location.state as { fleetEntryMode?: FleetEntryMode } | null)?.fleetEntryMode ?? null;
  const [entryModeChoice, setEntryModeChoice] = useState<FleetEntryMode | null>(seededEntryMode);
  const entryMode = derivedEntryMode ?? entryModeChoice;

  // The vehicles/claims/calculate screens (manual path only) are a linear wizard driven by
  // explicit "Next" clicks (fleetWorkspaceSteps.ts) rather than pure data derivation — adding the
  // first vehicle shouldn't bounce the user straight to the claims screen. This effect only
  // resolves a *resume* point, once, for a submission that already has some fleet data on load.
  const [manualStep, setManualStep] = useState<FleetWorkspaceStepKey | null>(null);
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (isLoading || hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    setManualStep(
      deriveInitialFleetStep({
        vehicles: vehiclesQuery.data ?? [],
        ccePeriods: ccePeriodsQuery.data ?? [],
        latestCalculation: latestCalculationQuery.data ?? null,
        report: reportQuery.data ?? null,
        riskScoringRequired:
          showsRiskScoringStep(submissionQuery.data) && !isRiskScoringOptional(submissionQuery.data),
        vriLocked: isVriLocked(submissionQuery.data),
      }),
    );
  }, [
    isLoading,
    vehiclesQuery.data,
    ccePeriodsQuery.data,
    latestCalculationQuery.data,
    reportQuery.data,
    submissionQuery.data,
  ]);

  // Lets the user click back to an earlier step via the Stepper without losing real progress.
  const [viewedStep, setViewedStep] = useState<FleetWorkspaceStepKey | null>(null);

  if (!submissionId) {
    return (
      <AppShell>
        <Alert tone="danger">No submission id in the URL.</Alert>
      </AppShell>
    );
  }

  const firstError =
    submissionQuery.error ??
    vehiclesQuery.error ??
    ccePeriodsQuery.error ??
    latestCalculationQuery.error ??
    documentsQuery.error ??
    reportQuery.error;

  if (isLoading || manualStep === null) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Spinner label="Loading fleet submission…" />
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

  // A Broker never walks the manual Vehicle Schedule/Claims Experience/Calculate/Review/Publish
  // path — that's underwriting's job, same rule `DocumentUploadWorkspace.tsx` already enforces for
  // the personal-lines flow. `NewFleetSubmissionPage` steers a Broker away from choosing "manual"
  // at creation time, but this re-checks here too, rather than trusting that alone.
  if (entryMode === "automation" || isBroker) {
    return <DocumentUploadWorkspace />;
  }

  if (entryMode === null) {
    return (
      <AppShell>
        <WorkspaceLayout
          submission={submissionQuery.data}
          fallbackTitle="Untitled fleet submission"
        >
          <ChooseEntryMethodStep onChoose={setEntryModeChoice} />
        </WorkspaceLayout>
      </AppShell>
    );
  }

  const report = reportQuery.data ?? null;

  // Risk Scoring (demo guide §6d) — Risk Scoring portal only; false/empty everywhere otherwise.
  const includeRiskScoring = showsRiskScoringStep(submissionQuery.data);
  const riskScoringRequired = includeRiskScoring && !isRiskScoringOptional(submissionQuery.data);
  const vriLocked = isVriLocked(submissionQuery.data);
  const steps = getFleetWorkspaceSteps({
    includeRiskScoring,
    riskScoringOptional: isRiskScoringOptional(submissionQuery.data),
  });

  // Once a report exists, review/publish is driven by its status (same as the personal-lines
  // flow, workspaceSteps.ts) — the wizard-style "Next" gating only applies before a report exists.
  // A re-locked VRI (an approved risk score was edited) sends it back to Risk Scoring first.
  const gatedStep: FleetWorkspaceStepKey = report
    ? vriLocked
      ? "risk_scoring"
      : report.status === "approved" || report.status === "published" || report.status === "locked"
        ? "publish"
        : "review"
    : manualStep;

  const completedSteps = deriveCompletedFleetSteps({
    vehicles: vehiclesQuery.data ?? [],
    ccePeriods: ccePeriodsQuery.data ?? [],
    latestCalculation: latestCalculationQuery.data ?? null,
    report,
    vriUnlocked: includeRiskScoring && Boolean(submissionQuery.data?.vri_unlocked_at),
  });
  const reachableSteps = new Set(completedSteps);
  reachableSteps.add(gatedStep);
  if (includeRiskScoring && latestCalculationQuery.data) reachableSteps.add("risk_scoring");

  const displayStep = viewedStep ?? gatedStep;
  const isViewingPastStep = displayStep !== gatedStep;
  const displayStepLabel = steps.find((s) => s.key === gatedStep)?.label ?? "current step";

  const turn = deriveWorkspaceTurn({ step: gatedStep, report, submission: submissionQuery.data, isBroker: false });

  return (
    <AppShell
      title={
        submissionQuery.data ? submissionName(submissionQuery.data.insured_company_name, submissionQuery.data.id) : undefined
      }
    >
      <WorkspaceLayout
        submission={submissionQuery.data}
        fallbackTitle="Untitled fleet submission"
        whereItStands={
          <WhereItStands
            turn={turn}
            action={
              isViewingPastStep ? (
                <Button size="sm" variant="tinted" onClick={() => setViewedStep(null)}>
                  Next: {displayStepLabel}
                </Button>
              ) : gatedStep === "risk_scoring" && turn.kind === "you" ? (
                <ReviewAnswersButton />
              ) : undefined
            }
          />
        }
        stepper={
          <Stepper
            steps={steps}
            currentKey={displayStep}
            completedKeys={completedSteps}
            reachableKeys={reachableSteps}
            onStepClick={(key) => setViewedStep(key as FleetWorkspaceStepKey)}
          />
        }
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

          {displayStep === "vehicles" && (
            <VehicleScheduleStep
              submissionId={submissionId}
              onAdvance={() => {
                setManualStep("claims");
                setViewedStep(null);
              }}
            />
          )}
          {displayStep === "claims" && (
            <ClaimsExperienceStep
              submissionId={submissionId}
              onAdvance={() => {
                setManualStep("calculate");
                setViewedStep(null);
              }}
            />
          )}
          {displayStep === "calculate" && (
            <CalculatePreviewStep
              submissionId={submissionId}
              onReportCreated={() => setViewedStep(null)}
              onAdvanceToRiskScoring={
                riskScoringRequired
                  ? () => {
                      setManualStep("risk_scoring");
                      setViewedStep(null);
                    }
                  : undefined
              }
            />
          )}
          {displayStep === "risk_scoring" && (
            <RiskScoringStep
              submissionId={submissionId}
              onReportCreated={() => setViewedStep(null)}
              onVriReleased={() => setViewedStep(null)}
              onContinue={() => setViewedStep(null)}
            />
          )}
          {displayStep === "review" && (
            <ReviewStep submissionId={submissionId} allowRequestDocuments={false} />
          )}
          {displayStep === "publish" && <PublishStep submissionId={submissionId} />}
      </WorkspaceLayout>
    </AppShell>
  );
}
