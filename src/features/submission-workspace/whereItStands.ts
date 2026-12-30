import type { Turn } from "@/components/Turn";
import type { Report, Submission } from "@/api/types";

/**
 * "Where it stands" for a submission workspace (the reference project's whose-turn rule), derived
 * only from real API state: the step the workflow is truthfully on (`workspaceSteps.ts` /
 * `fleetWorkspaceSteps.ts`), the report's status, the submission's status and the signed-in role.
 * The reference's mock API returns a ready-made turn; this backend has no such field, so the rules
 * live here — one place, presentation only, never used to gate an action.
 *
 * Underwriting acts at every internal step (ADR-0004: any internal user may); the Broker acts only
 * on an open documents request. Published and declined are the two end states.
 */
const NEXT_BY_STEP: Record<string, { next: string; then: string }> = {
  upload: { next: "Upload the documents for this quote", then: "The documents are analysed" },
  risk_scoring: { next: "Review the answers, then approve the risk score", then: "The VRI is generated" },
  analyze: { next: "Run the VRI analysis", then: "A draft report is ready to review" },
  vehicles: { next: "Add the vehicle schedule", then: "Add the claims experience" },
  claims: { next: "Add the claims experience", then: "Calculate the premium" },
  calculate: {
    next: "Calculate and preview the premium",
    then: "A draft report is ready to review",
  },
  review: { next: "Review the report and approve it", then: "Publish it to the broker" },
  publish: { next: "Publish the report", then: "The broker can open the quote" },
};

export function deriveWorkspaceTurn(args: {
  step: string;
  report: Report | null;
  submission: Submission | undefined;
  isBroker: boolean;
}): Turn {
  const { step, report, submission, isBroker } = args;
  const published = report?.status === "published" || report?.status === "locked";

  if (published) {
    return {
      kind: "done",
      next: "Nothing — the report is published",
      then: isBroker ? "Open your quote at any time" : "The broker can open the quote",
    };
  }
  if (report?.status === "rejected") {
    return {
      kind: "done",
      next: "Nothing — this submission was declined",
      then: "The workflow has ended",
    };
  }

  // End of the Risk Scoring workflow (opened from the Risk Scoring Workspace, 2026-11-06).
  if (step === "risk_score_approved") {
    return {
      kind: "done",
      next: "Nothing — the risk score is approved",
      then: "Choose Generate VRI to move on to the VRI",
    };
  }

  const documentsRequested = submission?.status === "documents_pending";

  if (isBroker) {
    return documentsRequested
      ? {
          kind: "you",
          actor: "You",
          actorDetail: "Broker",
          next: "Upload the documents the placement desk asked for",
          then: "The placement desk analyses them again",
        }
      : {
          kind: "other",
          actor: "Placement desk",
          next: "The placement desk reviews your documents",
          then: "You're notified when your quote is ready",
        };
  }

  if (documentsRequested && step !== "review" && step !== "publish") {
    return {
      kind: "other",
      actor: "The broker",
      next: "The broker uploads the requested documents",
      then: "You run the analysis again",
    };
  }
  if (submission?.status === "ai_processing" && step === "analyze") {
    return {
      kind: "other",
      actor: "The analysis",
      actorDetail: "Running now",
      next: "Wait for the analysis to finish",
      then: "A draft report is ready to review",
    };
  }

  const copy = NEXT_BY_STEP[step] ?? NEXT_BY_STEP.review;
  return { kind: "you", actor: "You", actorDetail: "Placement desk", ...copy };
}
