import {
  ChartColumn,
  CircleSlash,
  FileText,
  Gauge,
  Paperclip,
  Send,
  type LucideIcon,
} from "lucide-react";
import { statusTone, type StatusTone } from "@/components/StatusPill";
import type { Hue } from "@/components/Heading";
import type { Turn } from "@/components/Turn";
import type { SubmissionListItem } from "@/api/types";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";
import { submissionName } from "@/lib/utils";

/*
 * Pure display rules for one dashboard row, moved out of `SubmissionRow.tsx` (2026-11-02) so the
 * table row, the phone list row and the dashboard's attention counts share them. The rules are
 * unchanged from the row they came from.
 */

export function displayNameOf(item: SubmissionListItem): string {
  return submissionName(item.insured_company_name, item.id);
}

/** Where a published submission's report opens: the client quote for a Broker, the short report otherwise. */
export function reportPathFor(submission: SubmissionListItem, isBroker: boolean): string {
  return isBroker
    ? `/submissions/${submission.id}/report/client-quote`
    : `/submissions/${submission.id}/report/short`;
}

/**
 * `report_published`/`report_status` reflect the *report's* own outcome, which is what a viewer
 * actually cares about — `item.status` (the raw 11-state submission lifecycle) is not kept in
 * sync with it server-side (`SubmissionListItem`'s own spec description).
 */
export function isPublished(item: SubmissionListItem): boolean {
  return (
    item.report_published || item.report_status === "published" || item.report_status === "locked"
  );
}

/** Declined: the report was declined, or risk scoring ended it ("End here", `do_not_proceed`). */
export function isDeclined(item: SubmissionListItem): boolean {
  return item.report_status === "rejected" || item.risk_scoring?.decision === "do_not_proceed";
}

/**
 * The one grouping behind both the dashboard's figure cards and the Submissions page's filter
 * tiles (2026-11-16, project owner: the two showed different numbers). Every submission is in
 * exactly one group, in this order, so the groups always add up to the total.
 */
export type SubmissionGroup = "in_progress" | "documents" | "published" | "declined";

export function submissionGroupFor(item: SubmissionListItem): SubmissionGroup {
  if (isPublished(item)) return "published";
  if (isDeclined(item)) return "declined";
  if (item.status === "documents_pending") return "documents";
  return "in_progress";
}

/**
 * Published and declined are this workflow's two permanent end states (CLAUDE.md §7) and must be
 * checked ahead of `display_status`/raw `status`, for the same "a stale flag must never mask a
 * later terminal one" reason `workspaceSteps.ts`'s `deriveStatusLabel` documents at length for the
 * single-submission view. **Fixed 2026-08-19**: this row used to render `display_status` verbatim
 * even once published, so a submission that had ever had documents requested along the way could
 * still show that stale wording after publishing — same class of bug, same fix shape.
 */
export function statusFor(item: SubmissionListItem): { label: string; tone: StatusTone } {
  if (isPublished(item)) return { label: "Published", tone: "success" };
  if (item.report_status === "rejected") return { label: "Declined", tone: "danger" };
  if (item.report_status === "approved") return { label: "Approved", tone: "approved" };
  const riskTone = IS_RISK_SCORING_PORTAL
    ? RISK_DISPLAY_STATUS_TONES[item.display_status]
    : undefined;
  return { label: item.display_status, tone: riskTone ?? statusTone(item.status) };
}

/**
 * Risk Scoring portal only (demo guide §5a): the backend's fleet-only `display_status` values
 * while the VRI is locked. Only their colour is decided here — the wording is the backend's.
 */
const RISK_DISPLAY_STATUS_TONES: Record<string, StatusTone> = {
  "Risk Scoring": "scoring",
  "Risk Score Approved": "approved",
  "Not Proceeding": "danger",
  "With the Placement Desk": "waiting",
};

/**
 * `last_activity` is an opaque backend field (no event-type or timestamp guarantee tying it to
 * report-lifecycle changes) — confirmed it still shows a stale "documents requested" comment after
 * a report has since been approved but not yet published. There's no reliable timestamp to
 * reconcile the two against, so this mirrors the same precedence-order workaround already applied
 * to the pill above (`statusFor`): once the report has reached "approved" (a state that, in this
 * workflow, can only happen after any earlier document-request comment), prefer a caption derived
 * from that over whatever `last_activity` still says. Published/rejected are left to `last_activity`
 * as-is — those are already the terminal label on the pill itself, and there's no known case of a
 * stale pre-decision comment surviving past them the way there is for "approved but not published".
 */
export function activityCaptionFor(
  item: SubmissionListItem,
): { label: string; actorName?: string | null } | null {
  if (item.report_status === "approved" && !isPublished(item)) {
    return { label: "Report approved", actorName: item.underwriter?.name };
  }
  return item.last_activity
    ? { label: item.last_activity.label, actorName: item.last_activity.actor_name }
    : null;
}

/**
 * A best-effort next step, not an exhaustive state machine — the actual gating for what a user
 * can do next still lives inside the submission workspace itself (`workspaceSteps.ts`), which
 * this label doesn't need to replicate exactly: clicking through always lands on the truthful
 * current step regardless of what's printed on this button. Branches on `isBroker` first
 * (**fixed 2026-08-19** — it used to check `document_count`/`documents_pending` before role,
 * which meant a Company Admin/Underwriter viewing a submission with an open documents request got
 * the Broker-appropriate "Add documents" label instead of being sent back to analyse the reply).
 */
export function actionLabel(item: SubmissionListItem, isBroker: boolean): string {
  if (item.report_status === "rejected") return "View";

  if (isBroker) {
    if (item.document_count === 0) return "Upload documents";
    if (item.status === "documents_pending") return "Add documents";
    return "View";
  }

  if (IS_RISK_SCORING_PORTAL && item.display_status in RISK_DISPLAY_STATUS_TONES)
    return "Risk scoring";
  if (item.document_count === 0) return "Upload documents";
  if (item.status === "documents_pending" && item.report_status) return "Analyse again";
  if (item.status === "documents_pending") return "Analyse";
  return item.report_status ? "Review" : "Analyse";
}

/**
 * Whose turn it is on this row (the reference project's whose-turn rule), from the same fields as
 * `actionLabel`: a published or declined report needs nobody; an open documents request is the
 * Broker's turn; a running analysis is nobody's; anything else is underwriting's. Best-effort, like `actionLabel` — the workspace
 * itself still decides what can actually be done, and the row's button stays available either way.
 */
export function turnFor(item: SubmissionListItem, isBroker: boolean): Pick<Turn, "kind" | "actor"> {
  if (isPublished(item) || item.report_status === "rejected") return { kind: "done" };
  // The system is working (violet "Processing" pill): nobody needs to act until it finishes.
  if (item.status === "ai_processing") return { kind: "other", actor: "the analysis" };
  const brokerTurn = item.status === "documents_pending" || item.document_count === 0;
  if (isBroker) return brokerTurn ? { kind: "you" } : { kind: "other", actor: "Placement desk" };
  return item.status === "documents_pending"
    ? { kind: "other", actor: item.broker.name || "the broker" }
    : { kind: "you" };
}

/**
 * Which workflow stage a row is at, for the dashboard's Stage column (the reference Workbench shows
 * each stage with its own glyph in a tinted circle). A section hue, never a status colour — the
 * status pill beside it carries the status. Same fields and precedence as `statusFor`.
 */
export function stageFor(item: SubmissionListItem): { label: string; icon: LucideIcon; hue: Hue } {
  if (isPublished(item)) return { label: "Published", icon: Send, hue: "coral" };
  if (item.report_status === "rejected") return { label: "Closed", icon: CircleSlash, hue: "plum" };
  if (item.report_status === "approved") return { label: "Publish", icon: Send, hue: "coral" };
  if (item.report_status) return { label: "Review & approve", icon: FileText, hue: "plum" };
  if (isAtRiskScoringStage(item)) return { label: "Risk scoring", icon: Gauge, hue: "teal" };
  if (item.document_count === 0 || item.status === "documents_pending") {
    return { label: "Documents", icon: Paperclip, hue: "accent" };
  }
  return { label: "Analysis", icon: ChartColumn, hue: "teal" };
}

/**
 * Whether a submission is at the Risk scoring stage: the same rows `stageFor` labels "Risk
 * scoring", and the ones the Risk Scoring Workspace lists (2026-11-05). No report yet, and the
 * backend's `display_status` is one of its risk values. Risk Scoring portal only.
 */
export function isAtRiskScoringStage(item: SubmissionListItem): boolean {
  return (
    IS_RISK_SCORING_PORTAL &&
    !isPublished(item) &&
    !item.report_status &&
    item.display_status in RISK_DISPLAY_STATUS_TONES
  );
}

/** Every submission still listed, newest first. Archiving is this API's only soft-delete, so archived ones are hidden. */
export function activeSubmissions(items: SubmissionListItem[] | undefined): SubmissionListItem[] {
  return [...(items ?? [])]
    .filter((s) => s.status !== "archived")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}
