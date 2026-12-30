import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { PollingBanner } from "@/components/PollingBanner";
import { SegmentedControl } from "@/components/Choice";
import { SectionTitle } from "@/components/Heading";
import { ChartColumn, Play } from "lucide-react";
import { getErrorMessage } from "@/lib/errors";
import {
  useAiReviews,
  useRetryAiAnalysis,
} from "@/features/submission-workspace/hooks/useAiWorkflow";
import { useSubmissionReport } from "@/features/submission-workspace/hooks/useReportWorkflow";
import { useDocuments } from "@/features/submission-workspace/hooks/useDocuments";
import { hasUnanalyzedDocuments } from "@/features/submission-workspace/workspaceSteps";
import { useSelfHostedInferenceStatus } from "@/hooks/useSelfHostedInference";
import { useQueryClient } from "@tanstack/react-query";
import { useSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import {
  VRI_LOCKED_MESSAGE,
  isRiskScoringIncompleteError,
  isVriLocked,
} from "@/features/submission-workspace/riskScoringGate";
import type { AIProvider } from "@/api/types";
import {
  PROCESSING_PROVIDER_OPTIONS,
  SHOW_PROCESSING_METHOD_PICKER,
} from "@/features/submission-workspace/processingProviders";

// 60s was too short once the backend's ai-reviews/retry pipeline became a sequential
// extraction-then-narrative pair of LLM calls (confirmed 2026-08-07 against the real deployed
// backend) — genuine runs were completing shortly after the frontend had already given up.
// Raised again 2026-08-14 to 5 minutes, then 2026-08-26 to 10 minutes — self-hosted's real
// measured throughput (~7-9 tokens/sec, demo guide §7) pushes a full run well past 5 minutes on
// top of the existing multi-document/sequential-pipeline overhead already noted above.
const POLL_TIMEOUT_MS = 600_000;

/**
 * "Run AI Analysis" — the spec's only trigger is literally named "retry" (CLAUDE.md §7); this
 * button is labeled by what it does for the demo, not the endpoint's name. There's no explicit
 * `failed` signal from the poll target (demo guide §12) — a timeout without a `generated` review
 * is the only failure signal available, surfaced here rather than polling forever.
 */
export function AnalyzeStep({
  submissionId,
  onAnalysisComplete,
  autoRunProvider = null,
  onAutoRunHandled,
}: {
  submissionId: string;
  onAnalysisComplete?: () => void;
  /** Risk Scoring portal: set when Generate VRI sent the user here — start the run once on mount
   * with the processing method already chosen on Risk Scoring, instead of a second click. */
  autoRunProvider?: AIProvider | null;
  /** Clears `autoRunProvider` in the parent, so it can never fire a second time. */
  onAutoRunHandled?: () => void;
}) {
  const [pendingAnalysisResultId, setPendingAnalysisResultId] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [pollStartedAt, setPollStartedAt] = useState<number | null>(null);
  const [provider, setProvider] = useState<AIProvider>("bedrock");

  const retry = useRetryAiAnalysis(submissionId);
  const aiReviews = useAiReviews(submissionId, timedOut ? null : pendingAnalysisResultId);
  const reportQuery = useSubmissionReport(submissionId);
  const documentsQuery = useDocuments(submissionId);
  const selfHostedStatus = useSelfHostedInferenceStatus();
  const submissionQuery = useSubmission(submissionId);
  const queryClient = useQueryClient();
  // Risk Scoring portal only (always false otherwise): analysis stays locked until the risk score
  // is approved and Generate VRI is clicked (demo guide §6d checklist item 6).
  const vriLocked = isVriLocked(submissionQuery.data);

  const matchingReview = pendingAnalysisResultId
    ? aiReviews.data?.find((r) => r.ai_analysis_result_id === pendingAnalysisResultId)
    : undefined;
  const isPolling = Boolean(pendingAnalysisResultId) && !timedOut && matchingReview?.status !== "generated";

  // `derivedStep` in the parent workspace won't necessarily *change* when this run's review
  // reaches "generated" — a rerun after `documents_pending` starts from a workspace already
  // sitting on "review" (the prior report), so a plain "step changed" check there never fires.
  // Signal completion explicitly so the parent can clear a manually-viewed "analyze" override.
  useEffect(() => {
    if (matchingReview?.status === "generated") {
      onAnalysisComplete?.();
    }
  }, [matchingReview?.status, matchingReview?.ai_analysis_result_id, onAnalysisComplete]);

  // Once any review for this submission has actually completed, running analysis again would
  // only queue up another duplicate `ai-reviews/retry` call (each one adds its own entry to the
  // list `ReviewStep` picks from) — nothing in this demo's flow needs a second run once one has
  // succeeded, so the button is retired rather than left clickable.
  const hasUsableReview = (aiReviews.data ?? []).some(
    (r) => r.status === "generated" || r.status === "selected_for_report",
  );
  // ...unless there's a document uploaded after the most recent usable analysis (e.g. underwriting
  // asked for more documents and the broker replied) — then the Company User needs to be able to
  // run a fresh analysis over the newly-uploaded documents and pull the result into the same
  // report as a new version (`ReviewStep`'s analysis-history panel). **Changed 2026-08-19**: this
  // used to key off `submissionStatus === "documents_pending"` alone, which CLAUDE.md §7 documents
  // as a flag that never clears once set — that made "Run analysis again" permanently clickable
  // forever after a single request, even with nothing new to analyze. `hasUnanalyzedDocuments`
  // (`workspaceSteps.ts`, shared with `deriveCurrentStep` so the two never disagree) checks real
  // timestamps instead, so this naturally turns itself off again once a rerun actually happens. A
  // *declined* report no longer gets this treatment (2026-08-13, decline-is-terminal change) —
  // decline now permanently ends the workflow, so no further analysis can ever be run on this
  // submission again, matching ReviewStep hiding Approve/Decline/Request-documents once declined.
  const isDeclined = reportQuery.data?.status === "rejected";
  const canRerun =
    !isDeclined && hasUnanalyzedDocuments(documentsQuery.data ?? [], aiReviews.data ?? []);

  // The GPU node backing "In-house processing" is Super Admin-controlled and off by default
  // (bills by the hour) — running analysis against it while off would just fail after wasting the
  // 10-minute poll timeout, so block the run at the button rather than let it start.
  const selfHostedInactive =
    provider === "self_hosted" && Boolean(selfHostedStatus.data) && !selfHostedStatus.data?.enabled;

  useEffect(() => {
    if (!isPolling || !pollStartedAt) return;
    const timer = setTimeout(() => {
      if (Date.now() - pollStartedAt >= POLL_TIMEOUT_MS) {
        console.debug("[AI Analysis] poll timed out:", {
          pendingAnalysisResultId,
          matchingReview,
          allReviews: aiReviews.data,
        });
        setTimedOut(true);
      }
    }, POLL_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isPolling, pollStartedAt, pendingAnalysisResultId, matchingReview, aiReviews.data]);

  const runAnalysis = (runProvider: AIProvider) => {
    setTimedOut(false);
    retry.mutate(runProvider, {
      onSuccess: (result) => {
        console.debug("[AI Analysis] run started, will poll for:", result.id);
        setPendingAnalysisResultId(result.id);
        setPollStartedAt(Date.now());
      },
      onError: (error) => {
        // Backend safety net — the VRI was re-locked since this screen loaded. Refetching the
        // submission makes the workspace's derived step return to Risk Scoring.
        if (isRiskScoringIncompleteError(error)) {
          queryClient.invalidateQueries({ queryKey: ["submissions", submissionId], exact: true });
        }
      },
    });
  };
  const handleRun = () => runAnalysis(provider);

  // Generate VRI's hand-off: start once, only when a run is genuinely due (nothing usable yet, or a
  // document the last run never saw) and the chosen provider can actually serve it.
  const autoRunHandledRef = useRef(false);
  const autoRunReady = Boolean(autoRunProvider) && !vriLocked && Boolean(aiReviews.data) && Boolean(documentsQuery.data);
  useEffect(() => {
    if (!autoRunReady || !autoRunProvider || autoRunHandledRef.current) return;
    // Started on the next tick, not in the effect itself (fixed 2026-11-20): React's StrictMode
    // (dev) mounts, unmounts and remounts the step, and the unmount detaches `useMutation`'s
    // observer from a run already started, so the button span forever and the poll never began
    // (a refresh "fixed" it). The cleanup cancels the first timer; the remount's starts it once.
    const timer = setTimeout(() => {
      autoRunHandledRef.current = true;
      onAutoRunHandled?.();
      const providerUnavailable = autoRunProvider === "self_hosted" && !selfHostedStatus.data?.enabled;
      if ((hasUsableReview && !canRerun) || isDeclined || providerUnavailable) return;
      setProvider(autoRunProvider);
      runAnalysis(autoRunProvider);
    }, 0);
    return () => clearTimeout(timer);
    // runAnalysis is a fresh closure each render; the ref guard makes this a one-shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunReady, autoRunProvider]);

  return (
    <Card className="flex flex-col gap-5 md:p-6">
      <div className="flex flex-col gap-1">
        <SectionTitle icon={ChartColumn} hue="teal">Run VRI Analysis</SectionTitle>
        <p className="max-w-prose text-body text-label-secondary md:pl-12">
          Documents have passed the virus scan. Run the analysis to extract a structured summary
          and generate a draft report.
        </p>
      </div>

      {retry.isError && (
        <Alert tone="danger">
          {isRiskScoringIncompleteError(retry.error)
            ? VRI_LOCKED_MESSAGE
            : getErrorMessage(retry.error, "Could not start analysis.")}
        </Alert>
      )}

      {vriLocked && <Alert tone="warning">{VRI_LOCKED_MESSAGE}</Alert>}

      {timedOut && (
        <Alert tone="warning">
          Analysis is taking longer than expected and may have failed. Try running it again.
        </Alert>
      )}

      {isPolling && <PollingBanner
          label="Running analysis — this can take a little while…"
          hint="Keep this page open — the result appears here as soon as it's ready."
        />}

      {!isDeclined && !isPolling && (!hasUsableReview || canRerun) && (
        <div className="flex flex-col gap-3 rounded-control border border-separator bg-bg-elevated p-4">
          {SHOW_PROCESSING_METHOD_PICKER && (
            <div className="flex flex-col gap-1.5">
              <p id="processing-method-label" className="text-subheadline text-label">
                Processing method
              </p>
              <SegmentedControl
                label="Processing method"
                options={PROCESSING_PROVIDER_OPTIONS}
                value={provider}
                onValueChange={(value) => setProvider(value as AIProvider)}
                className="self-start"
              />
              {provider === "self_hosted" && (
                <>
                  <p className="max-w-prose text-footnote text-label-secondary">
                    Keeps documents on our own infrastructure rather than sending them out for
                    processing, with results comparable in accuracy to Standard processing.
                  </p>
                  {/* GPU node is Super Admin-controlled and bills by the hour (demo guide §7) — it
                      may not be running right now, so surface that before a run fails confusingly. */}
                  {selfHostedInactive && (
                    <p className="text-footnote text-orange-text">
                      In-house processing is currently off. Ask a Super Admin to enable it, or use
                      Standard processing instead.
                    </p>
                  )}
                  {selfHostedStatus.data?.enabled && !selfHostedStatus.data.ready && (
                    <p className="text-footnote text-orange-text">
                      In-house processing is starting up (~2-3 minutes) — analysis may fail until it's
                      ready.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          <Button
            className="self-start"
            onClick={handleRun}
            loading={retry.isPending}
            disabled={(hasUsableReview && !canRerun) || selfHostedInactive || vriLocked}
            leadingIcon={<Play aria-hidden />}
          >
            {hasUsableReview ? "Run VRI Analysis again" : "Run VRI Analysis"}
          </Button>
        </div>
      )}

      {isDeclined && !isPolling && (
        <Alert tone="danger">
          This submission was declined — its workflow has ended and no further analysis can be
          run.
        </Alert>
      )}

      {hasUsableReview && !isPolling && !canRerun && !isDeclined && (
        <Alert tone="success">Analysis complete — continuing to Review & Approve.</Alert>
      )}

    </Card>
  );
}
