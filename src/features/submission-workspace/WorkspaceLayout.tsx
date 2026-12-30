import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Card } from "@/components/Card";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";
import { formatDate, submissionName, untitledSubmissionName, userNotes } from "@/lib/utils";
import type { Submission } from "@/api/types";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { lastSubmissionList } from "@/lib/lastSubmissionList";

// Presentation-layer labels only, keyed off the real `Submission.product_line` value.
const PRODUCT_LINE_LABEL: Record<string, string> = {
  haulage_fleet: "Motor Fleet",
  personal_motor: "Personal Motor",
};

/**
 * Page frame shared by both submission workspaces (`DocumentUploadWorkspace`, `FleetWorkspacePage`),
 * in the reference project's placement layout (cc-poc-frontend `placement/PlacementLayout.tsx`,
 * 2026-11-02):
 *
 * - a back link above everything, below lg only (2026-11-04 mock-up: from lg the sidebar is the
 *   way back). It returns to the list the submission was opened from — Dashboard, Submissions or
 *   Risk Scoring Workspace (`lastSubmissionList`, 2026-11-05) — the same item the sidebar keeps lit;
 * - a header naming the submission (insured as the large title, then a `dl` of reference, created
 *   date and notes) with an optional `headerAction` on the right (the "Activity & messages"
 *   button, `ActivityPanelButton`, which opens the thread in a slide-over so steps use the full
 *   width);
 * - "Where it stands" (`whereItStands`) as its own banner, then the workflow stepper in its own
 *   card. Revised 2026-11-04 from the project owner's mock-up: these three used to share one
 *   header card.
 *
 * Deliberately shows no raw submission status pill: `Submission.status` isn't kept in sync with the
 * real workflow (CLAUDE.md §7) — the stepper and "Where it stands" (both derived from real
 * documents/reviews/report state) are the truthful progress indicators.
 */
export function WorkspaceLayout({
  submission,
  fallbackTitle,
  badges,
  whereItStands,
  stepper,
  banner,
  headerAction,
  children,
}: {
  submission: Submission | undefined;
  fallbackTitle: string;
  badges?: ReactNode;
  whereItStands?: ReactNode;
  stepper?: ReactNode;
  banner?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const backTo = lastSubmissionList(isBrokerOnly(useAuth()));
  const notes = userNotes(submission?.notes);
  const title = submission
    ? submission.insured_company_name?.trim()
      ? submissionName(submission.insured_company_name, submission.id)
      : notes || untitledSubmissionName(submission.id)
    : fallbackTitle;
  // Not in the Risk Scoring portal (2026-11-04): it only handles Haulage Fleet, which its sidebar
  // already says.
  const productLabel = submission && !IS_RISK_SCORING_PORTAL ? PRODUCT_LINE_LABEL[submission.product_line] : null;
  const showNotes = Boolean(notes) && notes !== title;

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={() => navigate(backTo.to)}
        className="inline-flex items-center gap-1 self-start text-subheadline text-accent-text hover:underline lg:hidden"
      >
        <ChevronLeft className="size-4" aria-hidden /> {backTo.label}
      </button>

      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-large-title text-label">{title}</h1>
          {/* One meta line (2026-11-02 simplification): reference, created date, notes, then the
              product tag and any badges on the same row. */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <dl className="flex flex-wrap items-center gap-x-5 gap-y-1 text-subheadline">
              {submission?.insured_company_number && <MetaItem label="Company Reg No">{submission.insured_company_number}</MetaItem>}
              {submission?.created_at && <MetaItem label="Created">{formatDate(submission.created_at)}</MetaItem>}
              {showNotes && <MetaItem label="Notes">{notes}</MetaItem>}
              {submission?.sent_to && <MetaItem label="Sent to">{sentToLabel(submission.sent_to)}</MetaItem>}
            </dl>
            {(productLabel || badges) && (
              <div className="flex flex-wrap items-center gap-2">
                {productLabel && (
                  <span className="inline-flex items-center rounded-full bg-tint-accent px-2 py-0.5 text-footnote font-medium text-accent-text ring-1 ring-inset ring-accent/35">
                    {productLabel}
                  </span>
                )}
                {badges}
              </div>
            )}
          </div>
        </div>
        {headerAction}
      </header>

      {whereItStands}
      {stepper && <Card className="md:p-5">{stepper}</Card>}

      {banner && <div className="flex flex-col gap-3">{banner}</div>}

      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

/** "Northgate Underwriting", "Every insurer on Cover Compass (3)" or "No insurers yet". */
function sentToLabel(sentTo: NonNullable<Submission["sent_to"]>): string {
  if (sentTo.send_to === "everyone") return `Every insurer on Cover Compass (${sentTo.insurers.length})`;
  if (sentTo.send_to === "selected") return sentTo.insurers.join(", ");
  if (sentTo.send_to === "insurer") return `Created by ${sentTo.insurers[0] ?? "the insurer"}`;
  if (!sentTo.insurers.length) return "No insurers in your network yet";
  return sentTo.insurers.join(", ");
}

function MetaItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <dt className="text-label-secondary">{label}</dt>
      <dd className="text-label">{children}</dd>
    </div>
  );
}
