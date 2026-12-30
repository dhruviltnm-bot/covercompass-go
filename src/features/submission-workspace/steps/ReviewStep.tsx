import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { StatusPill } from "@/components/StatusPill";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { EmptyState } from "@/components/EmptyState";
import { Spinner } from "@/components/Spinner";
import { Modal } from "@/components/Modal";
import { TextArea } from "@/components/TextArea";
import { Disclosure, InsetGroupedList, Row } from "@/components/Content";
import { SegmentedControl } from "@/components/Choice";
import { KeyFigure, SectionTitle, type Hue } from "@/components/Heading";
import {
  Cpu,
  Eye,
  FileText,
  Hash,
  Lightbulb,
  ListChecks,
  Pencil,
  Scale,
  ShieldCheck,
  History,
  type LucideIcon,
} from "lucide-react";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, humanizeStatus } from "@/lib/utils";
import { useAiReviews } from "@/features/submission-workspace/hooks/useAiWorkflow";
import {
  useApproveReport,
  useSelectAiReview,
  useSubmissionReport,
  useUpdateReportSection,
} from "@/features/submission-workspace/hooks/useReportWorkflow";
import { ReportDocument } from "@/features/submission-workspace/report/ReportDocument";
import { useSubmission, useUpdateSubmission } from "@/features/submission-workspace/hooks/useSubmission";
import { DeclineReportModal } from "@/features/submission-workspace/steps/DeclineReportModal";
import { RequestDocumentsModal } from "@/features/submission-workspace/steps/RequestDocumentsModal";
import type { ReportSection } from "@/api/types";

// The extraction pipeline's PII-redaction step occasionally leaves a placeholder token (e.g.
// "REDACTED-BANK_ACCOUNT_NUMBER") in a structured_summary field instead of a real value — seen on
// company_registration_number specifically. Not a real reference number; don't persist/backfill it.
function isRedactionPlaceholder(value: string | null | undefined): boolean {
  return typeof value === "string" && /^REDACTED\b/i.test(value.trim());
}

/** Each report section's glyph and hue (reference section hues — never a status). */
const SECTION_LOOK: Record<string, { icon: LucideIcon; hue: Hue }> = {
  summary: { icon: FileText, hue: "accent" },
  compliance_assessment: { icon: ShieldCheck, hue: "teal" },
  recommendations: { icon: Lightbulb, hue: "plum" },
  policy_comparison: { icon: Scale, hue: "coral" },
};

function SectionEditor({
  section,
  reportId,
  submissionId,
}: {
  section: ReportSection;
  reportId: string;
  submissionId: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(section.content);
  const update = useUpdateReportSection(submissionId);

  const handleSave = () => {
    update.mutate(
      { reportId, sectionId: section.id, payload: { content: draft } },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  return (
    <Disclosure
      defaultOpen
      summary={humanizeStatus(section.section_type)}
      icon={SECTION_LOOK[section.section_type]?.icon ?? FileText}
      hue={SECTION_LOOK[section.section_type]?.hue ?? "accent"}
      trailing={section.is_ai_generated ? <StatusPill status={null} tone="review" label="AI draft" /> : undefined}
    >
      {isEditing ? (
        <div className="flex flex-col gap-3">
          {update.isError && (
            <Alert tone="danger">{getErrorMessage(update.error, "Could not save this edit.")}</Alert>
          )}
          <TextArea
            label={`Edit ${humanizeStatus(section.section_type)}`}
            hideLabel
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={10}
            className="font-mono text-footnote"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDraft(section.content);
                setIsEditing(false);
              }}
            >
              Cancel
            </Button>
            <Button size="sm" loading={update.isPending} onClick={handleSave}>
              Save (creates a new version)
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button
            variant="plain"
            size="sm"
            className="self-end"
            leadingIcon={<Pencil aria-hidden />}
            onClick={() => setIsEditing(true)}
          >
            Edit
          </Button>
          <MarkdownRenderer content={section.content} variant="app" />
        </div>
      )}
    </Disclosure>
  );
}

export function ReviewStep({
  submissionId,
  allowRequestDocuments = true,
}: {
  submissionId: string;
  /**
   * `false` for the Haulage Fleet manual-entry path (`FleetWorkspacePage.tsx`) — that entry
   * method has no document-upload screen for "Request more documents" to send the broker back
   * to, unlike the document-upload path (`DocumentUploadWorkspace.tsx`, which this step is also
   * shared with).
   */
  allowRequestDocuments?: boolean;
}) {
  const reportQuery = useSubmissionReport(submissionId);
  const aiReviews = useAiReviews(submissionId, null);
  const selectAiReview = useSelectAiReview(submissionId);
  const approve = useApproveReport(submissionId);
  const submissionQuery = useSubmission(submissionId);
  const updateSubmission = useUpdateSubmission(submissionId);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"full" | "short">("full");
  const [isDeclineOpen, setIsDeclineOpen] = useState(false);
  const [isRequestDocumentsOpen, setIsRequestDocumentsOpen] = useState(false);

  const report = reportQuery.data ?? null;
  // Newest first — if "Run Analysis" was ever clicked more than once, the most recent completed
  // run reflects what the underwriter actually meant to review.
  const generatedReviews = (aiReviews.data ?? [])
    .filter((r) => r.status === "generated" || r.status === "selected_for_report")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const latestReview = generatedReviews[0] ?? null;
  // All reviews ever run for this submission, newest first — the "Analysis history" panel below
  // uses this (not `generatedReviews`) so a superseded/discarded run is still visible, just not
  // selectable.
  const allReviews = [...(aiReviews.data ?? [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  // Approved/published/locked/rejected are all states this app treats as committed (decline is
  // explicitly terminal, CLAUDE.md §7) — never allow swapping the underlying analysis out from
  // under one of those, even if a later rerun somehow produces a newer completed review.
  const isReportLocked = Boolean(
    report && ["approved", "published", "locked", "rejected"].includes(report.status),
  );

  /**
   * `POST /ai-reviews/{id}/select` can only ever target a review with status `generated` — the
   * spec is explicit that it 400s once a review is `superseded`/`discarded`/`selected_for_report`
   * (`docs/architecture/openapi-phase1.yaml`, the `/ai-reviews/{aiReviewId}/select` path). In
   * other words **each AI review can be selected exactly once, ever** — there is no "reselect".
   * That's why this only auto-applies the very first completed analysis (nothing to lose — no
   * report exists yet to prefer over it). A later rerun (e.g. after a broker's reply to
   * "documents_pending") is deliberately left as a one-click prompt below instead of applying
   * automatically: auto-applying every run the instant it lands would burn each one in turn
   * before the underwriter ever got to compare them, permanently losing the ability to go back to
   * an earlier run (confirmed against a real "run 3 times, can't reselect run 1 or 2" report —
   * this is a genuine backend constraint, not a frontend bug to route around).
   */
  const autoSelectedReviewIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (report || !latestReview) return;
    if (selectAiReview.isPending) return;
    if (autoSelectedReviewIdRef.current === latestReview.id) return;
    autoSelectedReviewIdRef.current = latestReview.id;
    selectAiReview.mutate(latestReview.id);
  }, [report, latestReview, selectAiReview]);

  /**
   * Backfills `insured_company_name`/`insured_company_number` from the AI-extracted
   * `structured_summary.company_details` once it's available, for a submission created without
   * them via `CompanyDetailsStep`'s "Skip" option — so the dashboard's list row (which reads the
   * raw `Submission` fields, not `structured_summary`) stops showing the `Submission <id>`
   * fallback once analysis has actually found a name. Only fleet submissions ever populate
   * `company_details` (personal lines uses `applicant.full_name` instead), so this is a no-op
   * there. Fires at most once per report (`backfilledCompanyDetailsRef`) and swallows failures —
   * a Broker calling this once the submission has left `draft` gets a 403 by design (see
   * `updateSubmission`'s docstring), and this is a best-effort convenience, not a user action.
   */
  const backfilledCompanyDetailsRef = useRef(false);
  useEffect(() => {
    if (backfilledCompanyDetailsRef.current) return;
    if (!submissionQuery.data || submissionQuery.data.insured_company_name) return;
    const companyDetails = report?.structured_summary?.company_details;
    const companyName = companyDetails?.company_name;
    if (!companyName || isRedactionPlaceholder(companyName)) return;
    const companyNumber = companyDetails?.company_registration_number;
    backfilledCompanyDetailsRef.current = true;
    updateSubmission.mutate(
      {
        insured_company_name: companyName,
        insured_company_number: isRedactionPlaceholder(companyNumber) ? undefined : companyNumber ?? undefined,
      },
      { onError: () => {} },
    );
  }, [submissionQuery.data, report, updateSubmission]);

  // A fresh completed run that hasn't been applied yet and — per the one-shot constraint above —
  // still can be (`status === "generated"`). Surfaced as a one-click prompt (below) rather than
  // fought over automatically.
  const hasNewerAnalysis =
    !isReportLocked &&
    Boolean(latestReview) &&
    latestReview!.status === "generated" &&
    latestReview!.id !== report?.created_from_ai_review_id;

  /** Switch the report to reflect a different completed analysis. Only ever called for a review
   * that's still `status: "generated"` (see the buttons below) — the backend rejects anything else. */
  const handleUseReview = (reviewId: string) => {
    selectAiReview.mutate(reviewId);
  };
  // `useMutation`'s own `variables` is which review the *current/last* call targeted — combined
  // with `isPending`, this scopes the loading state to the one row actually being changed instead
  // of lighting up every "Use this analysis" button in the history list at once (the bug reported
  // 2026-08-19: every button showed a stuck spinner and none of them were clickable, because they
  // all shared this same mutation's blanket `isPending`). Every button still disables while any
  // select is in flight, to avoid firing two at once — only the target row visibly spins.
  const isReviewPending = (reviewId: string) =>
    selectAiReview.isPending && selectAiReview.variables === reviewId;

  if (reportQuery.isLoading) {
    return (
      <Card>
        <Spinner label="Loading report…" />
      </Card>
    );
  }

  if (!report) {
    return (
      <Card className="flex flex-col gap-4 md:p-6">
        <div className="flex flex-col gap-1">
          <SectionTitle icon={FileText} hue="plum">Preparing report</SectionTitle>
          <p className="text-body text-label-secondary md:pl-12">
            Building the draft report from the completed analysis.
          </p>
        </div>

        {selectAiReview.isError && (
          <Alert
            tone="danger"
            action={
              <Button
                size="sm"
                variant="secondary"
                loading={selectAiReview.isPending}
                onClick={() => {
                  if (!latestReview) return;
                  handleUseReview(latestReview.id);
                }}
              >
                Try again
              </Button>
            }
          >
            {getErrorMessage(selectAiReview.error, "Could not select this analysis.")}
          </Alert>
        )}

        {!selectAiReview.isError &&
          (latestReview ? (
            <Spinner label="Preparing your report…" />
          ) : (
            <EmptyState title="No completed analysis yet" />
          ))}
      </Card>
    );
  }

  const sortedSections = [...report.sections].sort((a, b) => a.display_order - b.display_order);
  const isApproved = report.status === "approved" || report.status === "published" || report.status === "locked";
  const isDeclined = report.status === "rejected";

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 md:p-6">
        <SectionTitle
          icon={FileText} hue="plum"
          trailing={
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={report.status} />
              <Button variant="tinted" size="sm" leadingIcon={<Eye aria-hidden />} onClick={() => setIsPreviewOpen(true)}>
                Preview
              </Button>
            </div>
          }
        >
          VRI Report
        </SectionTitle>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <KeyFigure label="Version" icon={Hash} hue="accent">
            {report.current_version_number}
          </KeyFigure>
          <KeyFigure label="Processing" icon={Cpu} hue="teal">
            {humanizeStatus(report.ai_provider_used)}
          </KeyFigure>
          <KeyFigure label="Sections" icon={ListChecks} hue="plum">
            {sortedSections.length}
          </KeyFigure>
        </dl>
      </Card>

      {sortedSections.length === 0 ? (
        <Card>
          <EmptyState icon={FileText} title="This report has no sections yet." />
        </Card>
      ) : (
        sortedSections.map((section) => (
          <SectionEditor key={section.id} section={section} reportId={report.id} submissionId={submissionId} />
        ))
      )}

      {isDeclined && (
        <Alert tone="danger" title="Report declined">
          The decline reason has been recorded. This submission's workflow has now ended; no
          further analysis, approval, or publishing can happen for it.
        </Alert>
      )}

      {hasNewerAnalysis && (
        <Alert
          tone="info"
          title="A newer report is available for this submission"
          action={
            <Button
              size="sm"
              loading={isReviewPending(latestReview!.id)}
              disabled={selectAiReview.isPending}
              onClick={() => handleUseReview(latestReview!.id)}
            >
              Use latest report
            </Button>
          }
        />
      )}

      {selectAiReview.isError && (
        <Alert tone="danger">
          {getErrorMessage(selectAiReview.error, "Could not switch to that analysis.")}
        </Alert>
      )}

      {allReviews.length > 1 && (
        <InsetGroupedList
          header="Report history"
          footer="Every analysis run for this submission. An analysis can only ever be applied once — once a different one has been used, an earlier run can be viewed here but not reselected."
        >
          {allReviews.map((review) => {
            const isCurrent = review.id === report.created_from_ai_review_id;
            const isSelectable = !isReportLocked && !isCurrent && review.status === "generated";
            return (
              <Row
                key={review.id}
                leading={
                  <span
                    aria-hidden
                    className={
                      isCurrent
                        ? "flex size-8 items-center justify-center rounded-full bg-tint-green text-green-text"
                        : "flex size-8 items-center justify-center rounded-full bg-tint-gray text-gray-text"
                    }
                  >
                    <History className="size-4" strokeWidth={2} />
                  </span>
                }
                title={formatDateTime(review.created_at)}
                subtitle={
                  isCurrent ? (
                    <span className="font-medium text-accent-text">Currently using</span>
                  ) : review.status === "generated" ? (
                    "Not yet used"
                  ) : (
                    "No longer available — already applied earlier"
                  )
                }
                trailing={
                  isSelectable ? (
                    <Button
                      size="sm"
                      variant="tinted"
                      loading={isReviewPending(review.id)}
                      disabled={selectAiReview.isPending}
                      onClick={() => handleUseReview(review.id)}
                    >
                      Use this report
                    </Button>
                  ) : undefined
                }
              />
            );
          })}
        </InsetGroupedList>
      )}

      {approve.isError && (
        <Alert tone="danger">{getErrorMessage(approve.error, "Could not approve this report.")}</Alert>
      )}

      {!isApproved && !isDeclined && (
        <div className="flex flex-col gap-3 border-t border-separator pt-4 md:flex-row md:items-center md:justify-between">
          <p className="text-footnote text-label-secondary">
            Approving locks in this version for publishing. You can still edit sections until then.
          </p>
          <div className="flex flex-col-reverse gap-2 md:flex-row">
            {allowRequestDocuments && (
              <Button variant="secondary" onClick={() => setIsRequestDocumentsOpen(true)}>
                Request more documents
              </Button>
            )}
            <Button variant="destructive" onClick={() => setIsDeclineOpen(true)}>
              Decline
            </Button>
            <Button loading={approve.isPending} onClick={() => approve.mutate({ reportId: report.id })}>
              Approve report
            </Button>
          </div>
        </div>
      )}

      {isApproved && report.status === "approved" && (
        <Alert tone="success">Report approved — continue to Publish.</Alert>
      )}

      <Modal
        open={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title="VRI report preview"
        size="xl"
      >
        <div className="mb-4 flex justify-end print:hidden">
          <SegmentedControl
            label="Report view"
            options={[
              { value: "full", label: "Full report" },
              { value: "short", label: "Short report" },
            ]}
            value={previewMode}
            onValueChange={setPreviewMode}
          />
        </div>
        <ReportDocument
          report={report}
          submissionNotes={submissionQuery.data?.notes}
          mode={previewMode}
        />
      </Modal>

      <DeclineReportModal
        open={isDeclineOpen}
        onClose={() => setIsDeclineOpen(false)}
        reportId={report.id}
        submissionId={submissionId}
      />

      {allowRequestDocuments && (
        <RequestDocumentsModal
          open={isRequestDocumentsOpen}
          onClose={() => setIsRequestDocumentsOpen(false)}
          submissionId={submissionId}
        />
      )}
    </div>
  );
}
