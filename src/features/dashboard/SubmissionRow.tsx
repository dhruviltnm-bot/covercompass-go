import { useNavigate } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/Button";
import { StatusPill } from "@/components/StatusPill";
import { Modal, ModalActions } from "@/components/Modal";
import { Alert } from "@/components/Alert";
import { Row } from "@/components/Content";
import { TurnPill } from "@/components/Turn";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { cx, formatDate, formatTime } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useArchiveSubmission } from "@/features/dashboard/useArchiveSubmission";
import { useSubmissionTimeline } from "@/features/submission-workspace/hooks/useCommunicationThread";
import type { SubmissionListItem } from "@/api/types";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";
import { bandTone } from "@/features/dashboard/deskRiskBands";
import {
  actionLabel,
  activityCaptionFor,
  displayNameOf,
  isPublished,
  reportPathFor,
  stageFor,
  statusFor,
  turnFor,
} from "@/features/dashboard/submissionRowModel";
import { hueClasses } from "@/components/Heading";

const FLEET_BADGE = (
  <span className="inline-flex items-center rounded-full bg-bg-elevated px-1.5 py-0.5 text-caption uppercase text-gray-text ring-1 ring-inset ring-gray/60">
    Fleet
  </span>
);


/**
 * One submission in the dashboard table, in the reference project's Workbench style (a white
 * `DataTable` row: the name in accent when it's your turn, the status pill with the latest activity,
 * and a "Next action" column with a turn pill above its button). Dialogs are owned by the dashboard
 * (`onViewActivity`/`onDelete`), so each row stays a plain `<tr>`.
 */
export function SubmissionRow({
  submission,
  onViewActivity,
  onDelete,
  maxRiskScore,
}: {
  submission: SubmissionListItem;
  onViewActivity: () => void;
  onDelete: () => void;
  /** The active rule set's maximum — the list item itself doesn't carry one. */
  maxRiskScore?: number;
}) {
  const navigate = useNavigate();
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);

  const displayName = displayNameOf(submission);
  const published = isPublished(submission);
  const status = statusFor(submission);
  const activityCaption = activityCaptionFor(submission);
  const turn = turnFor(submission, isBroker);
  const stage = stageFor(submission);
  const action = actionLabel(submission, isBroker);
  const workspacePath = `/submissions/${submission.id}`;

  return (
    <tr className="border-t border-separator">
      <td className="min-w-[12rem] px-4 py-3 align-top">
        <button
          type="button"
          onClick={() => navigate(published ? reportPathFor(submission, isBroker) : workspacePath)}
          className={cx(
            "text-left text-body font-semibold hover:underline",
            turn.kind === "you" ? "text-accent-text" : "text-label",
          )}
        >
          {displayName}
        </button>
        {/* Two fixed lines rather than one wrapping line: on a narrower table the single line broke
            after every item and made each row five lines tall. */}
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-footnote text-label-secondary">
          {submission.product_line === "haulage_fleet" && FLEET_BADGE}
          <span className="whitespace-nowrap">
            {submission.document_count} file{submission.document_count === 1 ? "" : "s"}
          </span>
          {submission.insured_company_number && (
            <span className="whitespace-nowrap">· Company Reg No {submission.insured_company_number}</span>
          )}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-footnote text-label-secondary">
          Created {formatDate(submission.created_at)}, {formatTime(submission.created_at)}
        </p>
        {/* The Broker column only shows from xl; below that the name sits here instead. */}
        {!isBroker && (
          <p className="mt-0.5 truncate text-footnote text-label-secondary xl:hidden">
            {submission.broker.name}
          </p>
        )}
      </td>
      <td className="px-4 py-3 align-top">
        <StatusPill status={status.label} tone={status.tone} />
        {/* See activityCaptionFor: overrides the backend's last_activity once the report is
            approved-but-not-published, since that field doesn't reliably update on approval. */}
        {activityCaption && (
          <p className="mt-1.5 max-w-[14rem] truncate text-footnote text-label-secondary">
            {activityCaption.label}
            {activityCaption.actorName && ` — ${activityCaption.actorName}`}
          </p>
        )}
        <button
          type="button"
          onClick={onViewActivity}
          className="mt-0.5 block text-footnote font-medium text-accent-text hover:underline"
        >
          View activity
        </button>
      </td>
      <td className="hidden px-4 py-3 align-top 2xl:table-cell">
        <span className="flex items-center gap-2.5 whitespace-nowrap text-body text-label">
          <span aria-hidden className={cx("flex size-8 shrink-0 items-center justify-center rounded-full", hueClasses[stage.hue].tint, hueClasses[stage.hue].text)}>
            <stage.icon className="size-4" strokeWidth={2} />
          </span>
          {stage.label}
        </span>
      </td>
      {!isBroker && (
        <td className="hidden max-w-[10rem] px-4 py-3 align-top text-label xl:table-cell">
          {submission.broker.name}
        </td>
      )}
      {/* `risk_scoring` is always null for a Broker; the column isn't rendered for one either. */}
      {IS_RISK_SCORING_PORTAL && !isBroker && (
        <td className="px-4 py-3 align-top">
          {submission.risk_scoring?.band_label ? (
            <>
              <p className="whitespace-nowrap text-headline text-label tabular">
                {submission.risk_scoring.current_score != null ? (
                  <>
                    {submission.risk_scoring.current_score}
                    {maxRiskScore ? (
                      <span className="font-normal text-label-secondary"> / {maxRiskScore}</span>
                    ) : null}{" "}
                    pts
                  </>
                ) : (
                  "—"
                )}
              </p>
              <StatusPill
                status={submission.risk_scoring.band_label}
                tone={bandTone(submission.risk_scoring.band_key)}
                // Band actions can be long ("Refer to Zurich underwriting for approval"): wrap
                // inside a capped width instead of widening the whole table.
                className="mt-1 max-w-[13rem] whitespace-normal rounded-control text-left"
              />
            </>
          ) : (
            <span className="text-footnote text-label-secondary">Not yet scored</span>
          )}
        </td>
      )}
      <td className="whitespace-nowrap px-4 py-3 text-right align-top">
        {/* Button colour follows meaning: blue tint = your next step, green tint = open a
            finished report, white = just look. Delete is a quiet icon. No whose-turn pill
            (project owner, 2026-11-04: it cluttered the column; the button colour already says it). */}
        <div className="flex justify-end">
          <div className="flex items-center gap-1">
            {published ? (
              <Button size="sm" variant="confirm" onClick={() => navigate(reportPathFor(submission, isBroker))}>
                View report
              </Button>
            ) : (
              <Button
                size="sm"
                variant={turn.kind === "you" && action !== "View" ? "tinted" : "secondary"}
                onClick={() => navigate(workspacePath)}
              >
                {action}
                <ArrowRight aria-hidden />
              </Button>
            )}
            <IconButton
              size="sm"
              variant="ghost"
              className="text-label-tertiary hover:bg-tint-red hover:text-red-text"
              label={`Delete ${displayName}`}
              icon={<Trash2 aria-hidden />}
              onClick={onDelete}
            />
          </div>
        </div>
      </td>
    </tr>
  );
}

/** The same submission as an inset-grouped row, for phones (reference Workbench below `md`). */
export function SubmissionListRow({ submission }: { submission: SubmissionListItem }) {
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);
  const status = statusFor(submission);
  const published = isPublished(submission);
  return (
    <Row
      to={published ? reportPathFor(submission, isBroker) : `/submissions/${submission.id}`}
      title={displayNameOf(submission)}
      subtitle={
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <StatusPill status={status.label} tone={status.tone} />
          <TurnPill turn={turnFor(submission, isBroker)} />
        </span>
      }
    />
  );
}

export function SubmissionActivityModal({
  submission,
  onClose,
}: {
  submission: SubmissionListItem | null;
  onClose: () => void;
}) {
  const auth = useAuth();
  const timelineQuery = useSubmissionTimeline(submission?.id ?? "", Boolean(submission));
  return (
    <Modal
      open={Boolean(submission)}
      onClose={onClose}
      title={submission ? displayNameOf(submission) : ""}
      description="Activity and messages"
      size="xl"
    >
      <ActivityTimeline
        events={timelineQuery.data ?? []}
        currentUserId={auth.user?.id}
        isLoading={timelineQuery.isLoading}
        isError={timelineQuery.isError}
        errorMessage={getErrorMessage(timelineQuery.error, "Could not load activity.")}
        maxHeightClassName="max-h-[70vh]"
      />
    </Modal>
  );
}

export function DeleteSubmissionModal({
  submission,
  onClose,
}: {
  submission: SubmissionListItem | null;
  onClose: () => void;
}) {
  const archive = useArchiveSubmission();
  const displayName = submission ? displayNameOf(submission) : "";
  // One dialog serves every row now, so a previous row's error must not carry over.
  const close = () => {
    archive.reset();
    onClose();
  };
  return (
    <Modal open={Boolean(submission)} onClose={close} title="Delete this submission?">
      <div className="space-y-4">
        {archive.isError && (
          <Alert tone="danger">{getErrorMessage(archive.error, "Could not delete this submission.")}</Alert>
        )}
        <p className="text-body text-label-secondary">
          This removes "{displayName}" from your submissions list. This can't be undone from here.
        </p>
      </div>
      <ModalActions>
        <Button variant="secondary" disabled={archive.isPending} onClick={close}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={archive.isPending}
          onClick={() => submission && archive.mutate(submission.id, { onSuccess: close })}
        >
          Delete submission
        </Button>
      </ModalActions>
    </Modal>
  );
}
