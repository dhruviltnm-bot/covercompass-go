import type { AIReview, Document, Report } from "@/api/types";
import type { StepDefinition } from "@/components/Stepper";
import type { StatusTone } from "@/components/StatusPill";

export type WorkspaceStepKey =
  | "upload"
  | "risk_scoring"
  | "risk_score_approved"
  | "analyze"
  | "review"
  | "publish";

// Only Upload names who acts — every other step is always Underwriting, so saying so was noise
// (2026-11-02 simplification).
export const WORKSPACE_STEPS: StepDefinition[] = [
  { key: "upload", label: "Upload documents", owner: "Broker or placement desk" },
  { key: "analyze", label: "Run VRI Analysis" },
  { key: "review", label: "Review & approve" },
  { key: "publish", label: "Publish" },
];

/**
 * The Risk Scoring workflow's own, shorter stepper (2026-11-06): a submission opened from the Risk
 * Scoring Workspace ends at an approved risk score, not at a published VRI. The last step is a
 * completion marker with no screen of its own: it turns done once the assessment is `approved`.
 * Generate VRI hands the submission over to the full workflow (`getWorkspaceSteps` below).
 */
export const RISK_SCORING_WORKFLOW_STEPS: StepDefinition[] = [
  WORKSPACE_STEPS[0],
  { key: "risk_scoring", label: "Risk Scoring" },
  { key: "risk_score_approved", label: "Risk score approved" },
];

/**
 * The step list to render. Only a Haulage Fleet submission in the Risk Scoring portal gets the
 * extra step between Upload and Run analysis (demo guide §6d checklist item 1, gated by
 * `riskScoringGate.ts`'s `showsRiskScoringStep`) — personal lines, and every submission in the
 * existing portal, keep the original four steps.
 */
export function getWorkspaceSteps(args: {
  includeRiskScoring: boolean;
  riskScoringOptional?: boolean;
}): StepDefinition[] {
  if (!args.includeRiskScoring) return WORKSPACE_STEPS;
  return [
    WORKSPACE_STEPS[0],
    {
      key: "risk_scoring",
      label: args.riskScoringOptional ? "Risk Scoring (optional)" : "Risk Scoring",
    },
    ...WORKSPACE_STEPS.slice(1),
  ];
}

/**
 * Derives which stage of the guided workflow to show from real backend state (submission's
 * documents / AI reviews / report) rather than tracking a separate, easily-out-of-sync "wizard
 * step" in local state. Approve is folded into the "review" screen (CLAUDE.md's plan, presented
 * and approved 2026-07-29) rather than being its own page, since the approve action and the
 * report content it acts on belong on the same screen.
 *
 * Deliberately does NOT look at `submissionStatus`/`documents_pending` here (previously did, and
 * unconditionally forced "upload" — reverted 2026-08-13). No endpoint ever clears
 * `documents_pending` back off (CLAUDE.md §7's known gap), so that forced every "Request more
 * documents" into a permanent dead end: the screen was yanked to "upload" and could never advance
 * again, even once the requested document was actually uploaded, because "upload" was the only
 * reachable/completed step from then on (see `deriveCompletedSteps` below, which derives from
 * this function's return value). Letting the real document/AI-review/report signals govern
 * unconditionally means analysis/review/publish stay reachable throughout, and the workflow
 * naturally moves forward again the moment a clean document exists — `documents_pending` is
 * still surfaced, just as a non-blocking banner (`DocumentUploadWorkspace.tsx`) rather than a
 * hard navigation override.
 *
 * **Added 2026-08-19** — a document uploaded *after* the most recent usable analysis (e.g. a
 * broker's reply to "Request more documents", sent once the workspace is already sitting on
 * "review" with an existing report) now sends this back to "analyze" instead of leaving it on
 * "review" with a report that never looked at the new file. This is timestamp-driven, not a
 * status-flag check, so it can't repeat the `documents_pending`-never-clears dead-end bug above:
 * once the underwriter reruns analysis, the new AI review's `created_at` is later than the
 * document's `uploaded_at` again, the condition stops matching on its own, and the step moves
 * forward normally — no permanent flag involved.
 */
/**
 * True when some (clean) document was uploaded after the most recent usable analysis — i.e.
 * there's content on this submission the AI has never actually seen. Shared by
 * `deriveCurrentStep` (below) and `AnalyzeStep.tsx`'s rerun gate, so the step this sends the
 * workspace to and the button that's actually clickable there never disagree.
 */
export function hasUnanalyzedDocuments(documents: Document[], aiReviews: AIReview[]): boolean {
  if (documents.length === 0) return false;
  const usableAiReviews = aiReviews.filter(
    (r) => r.status === "generated" || r.status === "selected_for_report",
  );
  if (usableAiReviews.length === 0) return false;
  const latestAnalysisAt = Math.max(
    ...usableAiReviews.map((r) => new Date(r.created_at).getTime()),
  );
  const latestDocumentAt = Math.max(
    ...documents.map((d) => new Date(d.current_version.uploaded_at).getTime()),
  );
  return latestDocumentAt > latestAnalysisAt;
}

export function deriveCurrentStep(args: {
  documents: Document[];
  aiReviews: AIReview[];
  report: Report | null;
  submissionStatus?: string;
  /** `riskScoringGate.ts`'s `isVriLocked` — always false outside the Risk Scoring portal. Wins
   * over every later step (incl. an existing report), since an edit to an approved risk score
   * re-locks the VRI and the workflow must sit on Risk Scoring again until Generate VRI. */
  vriLocked?: boolean;
}): WorkspaceStepKey {
  const { documents, aiReviews, report, vriLocked = false } = args;

  const hasDocuments = documents.length > 0;
  const allClean =
    hasDocuments && documents.every((d) => d.current_version.virus_scan_status === "clean");

  if (!hasDocuments || !allClean) return "upload";

  if (vriLocked) return "risk_scoring";

  const hasUsableAiReview = aiReviews.some(
    (r) => r.status === "generated" || r.status === "selected_for_report",
  );
  if (!hasUsableAiReview) return "analyze";

  if (hasUnanalyzedDocuments(documents, aiReviews)) return "analyze";

  if (!report) return "review";
  if (report.status === "approved" || report.status === "published" || report.status === "locked") {
    return "publish";
  }
  return "review";
}

/**
 * A truthful, human-readable status for a submission, derived mainly from the same real signals
 * as `deriveCurrentStep` (documents/AI reviews/report) rather than the backend's 11-state
 * `SubmissionStatus` lifecycle, which nothing here advances except one value:
 * `request-additional-documents` (CLAUDE.md §7) genuinely moves it to `documents_pending`, so
 * `submissionStatus` is read for that one case below — every other value stays stale/unused,
 * still derived from real signals rather than displayed raw.
 *
 * Shows "More documents requested" whenever `submissionStatus === "documents_pending"`,
 * regardless of `step` — this is the one case where the raw backend status is more truthful than
 * the derived signals: the backend is explicitly saying underwriting asked for something, and
 * nothing clears that back off on its own (CLAUDE.md §7, `deriveCurrentStep`'s doc comment
 * above). Deliberately reverted 2026-08-13 from a version that only showed this while `step ===
 * "upload"` — that broke the common case where documents_pending is requested on top of an
 * already-clean, already-analysed document set (e.g. one extra supporting document asked for
 * after review had already started): `step` skips straight past "upload" there, so the label
 * silently fell through to a normal progress label and the broker's own dashboard stopped
 * showing the request at all, even though nothing new had been uploaded yet.
 * `deriveCurrentStep`'s navigation fix (not reading `submissionStatus` at all) is unrelated and
 * stays as-is — only this label needs the raw status.
 *
 * The published/locked check MUST run first and win outright, though (fixed 2026-08-13, same
 * day, second regression) — `documents_pending` is exactly as permanent as "published" is once
 * both have happened (neither one ever gets cleared), so without this ordering, a submission
 * that had documents requested at some point and *later* got fully approved and published would
 * show "More documents requested" forever instead of "Published", which is wrong: publish is
 * the definitive end state of the whole workflow and must always be reflected once reached,
 * regardless of what happened earlier in the submission's history.
 *
 * `report.status === "rejected"` MUST also be checked before `documents_pending` (fixed
 * 2026-08-13, decline-is-terminal change) — a decline is now the workflow's other permanent end
 * state (alongside publish), so it needs the exact same "wins over a stale, never-clearing
 * `documents_pending`" treatment as publish already gets above it, for the same reason: without
 * this ordering, a submission that ever had documents requested at any point earlier in its
 * history would show "More documents requested" forever instead of "Declined", even immediately
 * after a fresh decline.
 */
export function deriveStatusLabel(args: {
  documents: Document[];
  aiReviews: AIReview[];
  report: Report | null;
  submissionStatus?: string;
}): { label: string; tone: StatusTone } {
  const { documents, report, submissionStatus } = args;
  const step = deriveCurrentStep(args);

  if (report?.status === "published" || report?.status === "locked") {
    return { label: "Published", tone: "success" };
  }

  if (report?.status === "rejected") {
    return { label: "Declined", tone: "danger" };
  }

  if (submissionStatus === "documents_pending") {
    return { label: "More documents requested", tone: "warning" };
  }

  if (step === "upload") {
    return documents.length > 0
      ? { label: "Documents uploaded", tone: "info" }
      : { label: "Draft", tone: "neutral" };
  }
  if (step === "analyze") {
    return { label: "Ready for analysis", tone: "info" };
  }
  if (step === "review") {
    // The rejected case is handled above (it now wins over documents_pending too), so reaching
    // here for "review" always means a live, non-rejected report.
    return report
      ? { label: "In review", tone: "warning" }
      : { label: "Ready for review", tone: "info" };
  }
  // step === "publish" — the published/locked case already returned at the top of this function,
  // so reaching here always means "approved, not yet published".
  return { label: "Approved — ready to publish", tone: "success" };
}

/**
 * `risk_scoring` is deliberately not part of the positional order below: it's complete only once
 * the VRI has actually been released (`vriUnlocked`), never just because a later step is current —
 * an optional (pre-Risk-Scoring) fleet submission can reach Review without ever being scored.
 */
export function deriveCompletedSteps(
  current: WorkspaceStepKey,
  report: Report | null,
  vriUnlocked = false,
): Set<string> {
  const completed = new Set<string>();
  const order: WorkspaceStepKey[] = ["upload", "analyze", "review", "publish"];
  const currentIndex = order.indexOf(current === "risk_scoring" ? "analyze" : current);
  for (let i = 0; i < currentIndex; i += 1) {
    completed.add(order[i]);
  }
  if (report?.status === "published" || report?.status === "locked") {
    completed.add("publish");
  }
  if (vriUnlocked) completed.add("risk_scoring");
  return completed;
}
