import { ApiError } from "@/lib/errors";
import type { Submission } from "@/api/types";

/**
 * The placement desk's Risk Scoring gate (2026-11-17). Every submission is risk scored against the
 * broker's own fact finder template (Cover Compass Go scoring) before its VRI can be produced:
 * `risk_scoring_required && vri_unlocked_at === null` keeps Run analysis / Create report disabled
 * until the desk approves the risk score and clicks Generate VRI. The mock API's 409
 * `risk_scoring_incomplete` is only a safety net for this.
 */

/** Whether the Risk Scoring step appears at all: every submission on the placement desk. */
export function showsRiskScoringStep(submission: Submission | undefined): boolean {
  return Boolean(submission);
}

export function isRiskScoringOptional(submission: Submission | undefined): boolean {
  return showsRiskScoringStep(submission) && !submission?.risk_scoring_required;
}

export function isVriLocked(submission: Submission | undefined): boolean {
  return Boolean(submission?.risk_scoring_required) && !submission?.vri_unlocked_at;
}

/** The safety-net 409 on retry/select while the VRI is locked. */
export function isRiskScoringIncompleteError(error: unknown): boolean {
  return error instanceof ApiError && error.isConflict && error.errorCode === "risk_scoring_incomplete";
}

export const VRI_LOCKED_MESSAGE = "Approve the risk score and click Generate VRI first.";
