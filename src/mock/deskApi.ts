/**
 * Mock API routes for the placement desk (2026-11-17): submissions, documents, analysis runs, VRI
 * reports, comments, the activity timeline, fleet vehicles, claims experience, the fleet rating
 * engine, and releasing the VRI once the risk score is approved. Registered from `mockApi.ts`.
 *
 * A broker sees only their own submissions. Since 2026-11-18 the desk is shared across the platform
 * (`loadDesk()`): every underwriter organisation sees and works every brokerage's submissions
 * ("all review together"), while a broker using "View Underwriter Desk" sees only their own
 * brokerage's. Risk scores stay with the organisation that made them (`loadDb()`), scored against
 * its own templates.
 */
import type {
  AIReviewRetryRequest,
  ClaimsExperiencePeriodCreateRequest,
  CommentCreateRequest,
  DocumentBatchUploadRequest,
  SubmissionCommentType,
  FleetRatingCalculationRequest,
  RiskScoreRecord,
  SubmissionCreateRequest,
  SubmissionStatus,
  SubmissionUpdateRequest,
  VehicleCreateRequest,
} from "@/api/types";
import { demoView } from "@/mock/accounts";
import { personNameAnywhere } from "@/mock/profiles";
import { currentFirmId, currentFirmIsUnderwriter, loadDb, loadDesk, loadRoot, saveDb, uuid } from "@/mock/db";
import { connectedInsurers, everyInsurer } from "@/mock/network";
import { notifyRequestForQuote } from "@/mock/activity";
import { firmOfPerson } from "@/mock/activityHistory";
import {
  DOCUMENT_RATING_REQUEST,
  demoExtractedFleet,
  rate,
  vriSections,
  vriSummary,
  type DbAnalysis,
  type DbDocument,
  type DbReport,
  type DbSubmission,
  type VriInput,
} from "@/mock/submissions";

/** The signed-in person (the mock API's `Actor`); the desk only needs their id. */
type DeskUser = { id: string };
type Handler = (match: string[], request: { body: unknown }, user: DeskUser) => unknown;
type Route = (method: string, pattern: string, handler: Handler) => void;
type Fail = (status: number, detail: string, errorCode?: string) => never;

/** How long an analysis run takes to produce its VRI. */
const ANALYSIS_MS = 6_000;

/**
 * Desk-internal events a broker never sees in the timeline or as a list row's last activity (live
 * API, demo guide §6c/§6d): analysis runs, report creation, approve/decline, the rating engine,
 * and every risk scoring event (Generate VRI included).
 */
const INTERNAL_ACTIONS = new Set(["analyse", "select", "approved", "rejected", "calculate", "risk_score", "generate_vri"]);

/** The live API's list label for each submission status (`_STATUS_FALLBACK_LABELS`). */
const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  documents_pending: "Additional Documents Required",
  documents_approved: "Documents Approved",
  ai_processing: "Under Analysis",
  ai_completed: "Analysis Complete",
  underwriter_review: "Under Analysis",
  changes_requested: "Changes Requested",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

/**
 * How the desk's own events read on the submission's timeline, in the live API's wording
 * (`TIMELINE_LABELS`). null leaves one out, as live does: starting an analysis, creating the
 * report and running the rating engine aren't timeline events there; a finished analysis is
 * (added from the analysis runs themselves, see the timeline route). Events not listed keep their
 * own label. The Activity feed is unaffected: it reads `action`, not the label.
 */
const TIMELINE_LABEL: Record<string, string | null> = {
  analyse: null,
  select: null,
  calculate: null,
  generate_vri: "Generate VRI chosen",
  approved: "Report approved",
  rejected: "Report rejected",
  publish: "Report published",
  request_documents: "Additional documents requested",
};
const timelineLabel = (e: { action: string; label: string }): string | null =>
  e.action in TIMELINE_LABEL ? TIMELINE_LABEL[e.action] : e.label;

export function registerDeskRoutes(route: Route, fail: Fail, ID: string) {
  const nowIso = () => new Date().toISOString();
  const desk = () => loadDesk();
  /** An underwriter organisation, or a broker using "View Underwriter Desk". */
  const isDesk = () => currentFirmIsUnderwriter() || demoView() === "desk";
  const nameOf = (id: string | null) =>
    id ? (personNameAnywhere(Object.values(loadRoot().workspaces), id) ?? "Someone") : null;
  /** A broker (not the desk) only sees what the live API shows a broker. */
  const brokerViewer = () => !isDesk();
  const isInternal = (e: { action: string; resource_type: string }) =>
    INTERNAL_ACTIONS.has(e.action) || e.resource_type === "risk_assessment";
  /**
   * The role shown next to a name in the thread: the desk for an underwriter organisation (or a
   * broker working someone else's submission in "View Underwriter Desk"), otherwise the broker or
   * their account owner.
   */
  function roleOf(personId: string | null, s: DbSubmission): string | null {
    if (!personId) return null;
    const root = loadRoot();
    const firm = firmOfPerson(root, personId);
    if (!firm) return null;
    if (firm.type === "underwriter" || personId !== s.broker_id) return "underwriter";
    const member = root.workspaces[firm.id]?.team.members.find((m) => m.id === personId);
    return member?.role === "company_admin" ? "company_admin" : "broker";
  }
  /** Someone in this brokerage who can sign in, so a submission can be made for them. */
  const isMember = (id: string) => loadDb().team.members.some((m) => m.id === id && m.status === "active");
  /** The brokerage of an active broker anywhere on the platform, for an underwriter's new submission. */
  function brokerageOf(id: string): string | null {
    const root = loadRoot();
    const firm = root.firms.find(
      (f) =>
        f.type === "broker" &&
        f.status === "active" &&
        root.workspaces[f.id]?.team.members.some((m) => m.id === id && m.status === "active" && m.role !== "underwriter"),
    );
    return firm?.id ?? null;
  }

  /**
   * Who sees a submission: an underwriter organisation every one, a broker in the desk view their
   * own brokerage's, and a broker otherwise only their own.
   */
  function visible(s: DbSubmission, user: DeskUser): boolean {
    if (s.archived_at) return false;
    // An insurer sees what was sent to it (My Network, 2026-11-18); older submissions went to everyone.
    if (currentFirmIsUnderwriter()) return !s.recipients || s.recipients.includes(currentFirmId());
    if (demoView() === "desk") return s.company_id === currentFirmId();
    return s.broker_id === user.id;
  }

  function event(submissionId: string, label: string, actorId: string | null, action = "update", resource = "submission") {
    desk().events.push({ id: uuid(), submission_id: submissionId, at: nowIso(), label, actor_id: actorId, action, resource_type: resource });
  }

  function findSubmission(id: string, user: DeskUser): DbSubmission {
    const s = desk().submissions.find((x) => x.id === id);
    if (!s || !visible(s, user)) fail(404, "Submission not found.");
    settle(s);
    return s;
  }

  /** Once every analysis run has finished, the submission is no longer "ai_processing" (live: `ai_completed`). */
  function settle(s: DbSubmission) {
    if (s.status !== "ai_processing") return;
    const now = nowIso();
    if (desk().analyses.every((a) => a.submission_id !== s.id || a.ready_at <= now)) s.status = "ai_completed";
  }

  function touch(s: DbSubmission) {
    s.updated_at = nowIso();
  }

  function riskScoreOf(submissionId: string): RiskScoreRecord | undefined {
    return loadDb()
      .riskScores.filter((r) => r.submission_id === submissionId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  }

  function reportOf(submissionId: string): DbReport | undefined {
    return desk().reports.find((r) => r.submission_id === submissionId);
  }

  function documentsOf(submissionId: string) {
    return desk().documents.filter((d) => d.submission_id === submissionId);
  }

  // --- Response shapes ----------------------------------------------------------------------------

  const submissionResponse = (s: DbSubmission) => ({
    id: s.id,
    company_id: s.company_id,
    broker_id: s.broker_id,
    underwriter_id: null,
    status: s.status,
    product_line: s.product_line,
    notes: s.notes,
    insured_company_name: s.insured_company_name,
    insured_company_number: s.insured_company_number,
    broker_contact_id: null,
    risk_scoring_required: s.risk_scoring_required,
    vri_unlocked_at: s.vri_unlocked_at,
    created_at: s.created_at,
    submitted_at: s.created_at,
    document_count: documentsOf(s.id).length,
    deleted_at: s.archived_at,
    sent_to: sentTo(s),
    broker_name: nameOf(s.broker_id),
    brokerage_name: loadRoot().firms.find((f) => f.id === s.company_id)?.name || null,
  });

  /** Who it went to, by name (My Network, 2026-11-18). */
  function sentTo(s: DbSubmission) {
    const root = loadRoot();
    // Made before My Network (2026-11-18): every insurer on Cover Compass sees it.
    const ids = s.recipients ?? everyInsurer(root);
    const network = connectedInsurers(root, s.company_id);
    const recipients = ids.map((id) => {
      const firm = root.firms.find((f) => f.id === id);
      const details = firm?.details;
      return {
        id,
        name: firm?.name || "An insurer",
        connected: network.includes(id),
        location: [details?.town, details?.county].filter(Boolean).join(", ") || null,
        logo: details?.logo ?? null,
      };
    });
    return {
      // No `send_to` on a submission with recipients: an insurer made it themselves, from
      // documents a broker emailed them.
      send_to: s.recipients ? (s.send_to ?? ("insurer" as const)) : ("everyone" as const),
      insurers: recipients.map((r) => r.name),
      recipients,
    };
  }

  const actor = (id: string) => ({ id, name: nameOf(id) ?? "Broker", role: "broker" as const });

  /**
   * The list's status, in the live API's order and wording (`_compute_display_status`): an open
   * documents request, then the report's outcome, then a running analysis, then (while the VRI is
   * still locked) the risk scoring stage, then the submission's own status.
   */
  function displayStatus(s: DbSubmission, report: DbReport | undefined, risk: RiskScoreRecord | undefined): string {
    if (s.status === "documents_pending") return "Additional Documents Required";
    if (report?.status === "published" || report?.status === "locked") return "Published";
    if (report?.status === "approved") return "Approved";
    if (report?.status === "rejected") return "Rejected";
    if (s.status === "ai_processing") return "Under Analysis";
    const hasDocuments = documentsOf(s.id).length > 0;
    if (!s.vri_unlocked_at && (risk || (s.risk_scoring_required && hasDocuments))) {
      // A broker never sees the desk's risk scoring (live: "With Underwriting").
      if (brokerViewer()) return "With the Placement Desk";
      if (risk?.status === "approved") return "Risk Score Approved";
      return "Risk Scoring";
    }
    return STATUS_LABEL[s.status] ?? s.status;
  }

  function listItem(s: DbSubmission) {
    const docs = documentsOf(s.id);
    const report = reportOf(s.id);
    const risk = riskScoreOf(s.id);
    const lastDoc = docs[docs.length - 1];
    settle(s);
    const lastEvent = desk()
      .events.filter((e) => e.submission_id === s.id && !(brokerViewer() && isInternal(e)) && timelineLabel(e) != null)
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    const pending = desk().comments.find((c) => c.submission_id === s.id && c.comment_type === "additional_documents_request");
    return {
      id: s.id,
      status: s.status,
      display_status: displayStatus(s, report, risk),
      product_line: s.product_line,
      insured_company_name: s.insured_company_name,
      insured_company_number: s.insured_company_number,
      created_at: s.created_at,
      submitted_at: s.created_at,
      updated_at: s.updated_at,
      created_by: actor(s.created_by),
      broker: actor(s.broker_id),
      underwriter: null,
      document_count: docs.length,
      last_document_upload: lastDoc
        ? { uploaded_by: lastDoc.uploaded_by, uploaded_by_name: nameOf(lastDoc.uploaded_by), uploaded_at: lastDoc.uploaded_at }
        : null,
      report_status: report?.status ?? null,
      report_published: report?.status === "published" || report?.status === "locked",
      pending_documents_reason: s.status === "documents_pending" ? (pending?.comment ?? null) : null,
      last_activity: lastEvent ? { occurred_at: lastEvent.at, label: timelineLabel(lastEvent) ?? lastEvent.label, actor_name: nameOf(lastEvent.actor_id) } : null,
      // Brokers never see the desk's risk scoring.
      risk_scoring:
        isDesk() && risk
          ? {
              status: risk.status === "reading" ? "processing" : risk.status,
              current_score: risk.result?.total ?? null,
              band_key: risk.result?.band?.key ?? null,
              band_label: risk.result?.band?.label ?? null,
              decision: s.vri_unlocked_at ? "generate_vri" : null,
            }
          : null,
    };
  }

  const documentResponse = (d: DbDocument) => ({
    id: d.id,
    submission_id: d.submission_id,
    owner_company_id: desk().submissions.find((x) => x.id === d.submission_id)?.company_id ?? currentFirmId(),
    owner_user_id: d.uploaded_by,
    created_by: d.uploaded_by,
    document_type: "broker_presentation",
    current_version: {
      id: d.id,
      document_id: d.id,
      version_number: 1,
      original_filename: d.filename,
      content_type: d.content_type,
      size_bytes: d.size_bytes,
      virus_scan_status: "clean",
      uploaded_by: d.uploaded_by,
      uploaded_at: d.uploaded_at,
      is_current: true,
    },
    approval_status: "pending",
    approved_by: null,
    approved_at: null,
    approved_version: null,
    rejected_reason: null,
    deleted_at: null,
    sensitivity: null,
    submission_comment_id: d.comment_id,
  });

  const reviewResponse = (a: DbAnalysis) => ({
    id: a.review_id,
    submission_id: a.submission_id,
    ai_analysis_result_id: a.id,
    prompt_template_id: null,
    // Live: a rating engine run is wrapped as a "manual-entry" review on the `auto` provider.
    model_identifier: a.kind === "rating" ? "manual-entry" : "document-reader",
    provider: a.kind === "rating" ? "auto" : a.provider,
    status: a.review_status,
    routing_mode: "auto",
    override_reason: null,
    classification_snapshot: null,
    compared_to_ai_review_id: null,
    reviewed_by: null,
    review_notes: null,
    selected_at: a.selected_at,
    created_at: a.ready_at,
  });

  /**
   * Like the live API (`_structured_summary_for_report`), the report's `structured_summary` is
   * built again on every read from the analysis behind it, so it follows the latest data. A report
   * saved before 2026-11-20 (four sections, one of them `policy_comparison`, which live never
   * creates) is rebuilt in the live shape the first time it is read.
   */
  function reportResponse(r: DbReport) {
    const db = desk();
    const analysis = db.analyses.find((a) => a.review_id === r.created_from_ai_review_id);
    const s = db.submissions.find((x) => x.id === r.submission_id);
    const input = analysis && s ? vriInputFor(s, analysis) : null;
    if (input) {
      r.structured_summary = vriSummary(input);
      if (r.sections.some((x) => x.section_type === "policy_comparison")) r.sections = vriSections(input, uuid);
    }
    return {
      id: r.id,
      submission_id: r.submission_id,
      created_from_ai_review_id: r.created_from_ai_review_id,
      status: r.status,
      current_version_number: r.current_version_number,
      published_version_number: r.published_version_number,
      ai_provider_used: analysis?.kind === "rating" ? "auto" : r.provider,
      sections: [...r.sections].sort((a, b) => a.display_order - b.display_order),
      structured_summary: r.structured_summary,
    };
  }

  function vriInputFor(s: DbSubmission, analysis: DbAnalysis): VriInput {
    const db = desk();
    const calculationId = analysis.calculation_id;
    const calc = calculationId ? db.calculations.find((c) => c.id === calculationId) : undefined;
    const vehicles = db.vehicles.filter((v) => v.submission_id === s.id).length;
    const periods = db.claimsPeriods.filter((p) => p.submission_id === s.id);
    const docs = documentsOf(s.id);
    if (!calc) {
      // The document path: like the live analysis, read the Vehicle Schedule and Confirmed Claims
      // Experience from the documents (a made-up fleet for the demo), then rate them.
      const extracted = demoExtractedFleet(s.id);
      return {
        submission: s,
        calculationId: analysis.id,
        rating: rate(extracted.vehicles, extracted.periods, DOCUMENT_RATING_REQUEST),
        vehicleCount: extracted.vehicles.length,
        documentNames: docs.map((d) => d.filename),
        claims5yr: extracted.periods.reduce((t, p) => t + p.total_number_of_claims, 0),
        periods: extracted.periods,
        extracted: true,
      };
    }
    return {
      submission: s,
      calculationId: calc.id,
      rating: calc.result_snapshot,
      vehicleCount: vehicles,
      documentNames: docs.map((d) => d.filename),
      claims5yr: periods.reduce((t, p) => t + p.total_number_of_claims, 0),
      periods,
    };
  }

  function reportFromReview(analysis: DbAnalysis): DbReport {
    const db = desk();
    const s = db.submissions.find((x) => x.id === analysis.submission_id)!;
    const input = vriInputFor(s, analysis);
    for (const other of db.analyses)
      if (other.submission_id === s.id && other.review_status === "selected_for_report") other.review_status = "superseded";
    analysis.review_status = "selected_for_report";
    analysis.selected_at = nowIso();
    let report = reportOf(s.id);
    if (report) {
      report.created_from_ai_review_id = analysis.review_id;
      report.status = "draft";
      report.current_version_number += 1;
      report.provider = analysis.provider;
      // Live refreshes only the Summary section on a new selection: the other two may hold the
      // desk's own edits (`_update_report_from_selection`).
      const fresh = vriSections(input, uuid);
      const summary = report.sections.find((x) => x.section_type === "summary");
      if (summary && !report.sections.some((x) => x.section_type === "policy_comparison")) summary.content = fresh[0].content;
      else report.sections = fresh;
      report.structured_summary = vriSummary(input);
      report.updated_at = nowIso();
    } else {
      report = {
        id: uuid(),
        submission_id: s.id,
        created_from_ai_review_id: analysis.review_id,
        status: "draft",
        current_version_number: 1,
        published_version_number: null,
        provider: analysis.provider,
        sections: vriSections(input, uuid),
        structured_summary: vriSummary(input),
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      db.reports.push(report);
    }
    s.status = "underwriter_review";
    touch(s);
    return report;
  }

  function requireDesk() {
    if (!isDesk()) fail(403, "Only the placement desk can do that.");
  }

  function findReport(id: string, user: DeskUser): DbReport {
    const report = desk().reports.find((r) => r.id === id);
    if (!report) fail(404, "Report not found.");
    findSubmission(report.submission_id, user);
    return report;
  }

  // --- Submissions ---------------------------------------------------------------------------------

  route("GET", "/submissions", (_m, _r, user) => {
    const items = desk()
      .submissions.filter((s) => visible(s, user))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map(listItem);
    return { items, total: items.length, page: 1, page_size: 100 };
  });
  route("POST", "/submissions", (_m, { body }, user) => {
    const request = body as SubmissionCreateRequest;
    const created = nowIso();
    let brokerId = user.id;
    let companyId = currentFirmId();
    if (currentFirmIsUnderwriter()) {
      // An underwriter sends nothing in themselves: the submission is for a broker, in their brokerage.
      const brokerage = request.broker_id ? brokerageOf(request.broker_id) : null;
      if (!request.broker_id || !brokerage) fail(422, "Choose the broker this submission is for.");
      brokerId = request.broker_id;
      companyId = brokerage;
    } else if (isDesk() && request.broker_id && isMember(request.broker_id)) brokerId = request.broker_id;
    const s: DbSubmission = {
      id: uuid(),
      product_line: request.product_line ?? "haulage_fleet",
      insured_company_name: request.insured_company_name?.trim() || null,
      insured_company_number: request.insured_company_number?.trim() || null,
      notes: request.notes ?? null,
      status: "draft",
      broker_id: brokerId,
      company_id: companyId,
      created_by: user.id,
      created_at: created,
      updated_at: created,
      risk_scoring_required: true,
      vri_unlocked_at: null,
      archived_at: null,
    };
    // Who receives it (My Network, 2026-11-18). An insurer's own submission (from documents a
    // broker emailed them) stays with that insurer; a broker's goes to their connected insurers,
    // and to every insurer on Cover Compass if they chose so.
    const root = loadRoot();
    let notify: string[] = [];
    if (currentFirmIsUnderwriter()) s.recipients = [currentFirmId()];
    else {
      if (request.send_to === "everyone") {
        // The broker may pick some of the insurers on Cover Compass (2026-11-19).
        const all = everyInsurer(root);
        const picked = Array.isArray(request.insurer_ids) ? all.filter((id) => request.insurer_ids!.includes(id)) : all;
        if (!picked.length) fail(422, "Choose at least one insurer to send it to.");
        s.send_to = picked.length === all.length ? "everyone" : "selected";
        s.recipients = picked;
      } else {
        s.send_to = "network";
        s.recipients = connectedInsurers(root, companyId);
      }
      notify = s.recipients;
    }
    desk().submissions.push(s);
    event(s.id, isDesk() ? `Submission created for ${nameOf(brokerId)}` : "Submission created", user.id, "create");
    saveDb();
    const brokerage = root.firms.find((f) => f.id === companyId)?.name ?? "";
    notifyRequestForQuote(s, notify, { id: user.id, name: nameOf(user.id) ?? "A broker" }, brokerage);
    return submissionResponse(s);
  });
  route("GET", `/submissions/${ID}`, ([id], _r, user) => submissionResponse(findSubmission(id, user)));
  route("PATCH", `/submissions/${ID}`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const request = body as SubmissionUpdateRequest;
    if (request.insured_company_name !== undefined) s.insured_company_name = request.insured_company_name ?? null;
    if (request.insured_company_number !== undefined) s.insured_company_number = request.insured_company_number ?? null;
    if (request.notes !== undefined) s.notes = request.notes ?? null;
    touch(s);
    saveDb();
    return submissionResponse(s);
  });
  route("PATCH", `/submissions/${ID}/status`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const status = (body as { status: SubmissionStatus }).status;
    if (status === "archived") {
      s.archived_at = nowIso();
      event(s.id, "Submission deleted", user.id);
    } else s.status = status;
    touch(s);
    saveDb();
    return submissionResponse(s);
  });
  route("POST", `/submissions/${ID}/request-additional-documents`, ([id], { body }, user) => {
    requireDesk();
    const s = findSubmission(id, user);
    const reason = (body as { reason?: string }).reason?.trim();
    if (!reason) fail(422, "Say which documents are needed.");
    desk().comments.push({ id: uuid(), submission_id: s.id, author_id: user.id, comment: reason, comment_type: "additional_documents_request", responds_to_comment_id: null, created_at: nowIso() });
    s.status = "documents_pending";
    event(s.id, "More documents requested", user.id, "request_documents", "submission_comment");
    touch(s);
    saveDb();
    return submissionResponse(s);
  });

  // Comments and the activity timeline
  route("GET", `/submissions/${ID}/comments`, ([id], _r, user) =>
    desk().comments.filter((c) => c.submission_id === findSubmission(id, user).id),
  );
  route("POST", `/submissions/${ID}/comments`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const request = body as CommentCreateRequest;
    if (!request.comment?.trim()) fail(422, "Write a message first.");
    const comment = { id: uuid(), submission_id: s.id, author_id: user.id, comment: request.comment.trim(), comment_type: request.comment_type ?? "general", responds_to_comment_id: request.responds_to_comment_id ?? null, created_at: nowIso() };
    desk().comments.push(comment);
    touch(s);
    saveDb();
    return comment;
  });
  /**
   * The thread, shaped like the live API's (demo guide §6c): oldest first, one row per comment and
   * per uploaded file, with each person's role. A broker's view leaves out desk-internal events.
   * Uploads and document requests come from the documents and comments themselves, so their own
   * events (kept for the Activity feed) are skipped here.
   */
  route("GET", `/submissions/${ID}/timeline`, ([id], _r, user) => {
    const s = findSubmission(id, user);
    const db = desk();
    const row = (fields: { at: string; label: string; actor: string | null; action: string; resource_type: string; resource_id: string; message?: string | null; comment_id?: string | null; comment_type?: string | null; responds_to_comment_id?: string | null }) => ({
      occurred_at: fields.at,
      label: fields.label,
      actor_type: fields.actor ? "user" : "system",
      actor_user_id: fields.actor,
      actor_name: nameOf(fields.actor),
      actor_role: roleOf(fields.actor, s),
      action: fields.action,
      resource_type: fields.resource_type,
      resource_id: fields.resource_id,
      message: fields.message ?? null,
      comment_id: fields.comment_id ?? null,
      comment_type: fields.comment_type ?? null,
      responds_to_comment_id: fields.responds_to_comment_id ?? null,
    });
    const events = db.events
      .filter((e) => e.submission_id === s.id && e.action !== "upload" && e.action !== "request_documents")
      .filter((e) => !(brokerViewer() && isInternal(e)) && timelineLabel(e) != null)
      .map((e) => row({ at: e.at, label: timelineLabel(e)!, actor: e.actor_id, action: e.action, resource_type: e.resource_type, resource_id: s.id }));
    // Live records a finished analysis (documents or the rating engine) as a system event, never
    // shown to the broker. (Live says "AI analysis finished"; Go keeps "AI" off the screen.)
    const now = nowIso();
    const finished = brokerViewer()
      ? []
      : db.analyses
          .filter((a) => a.submission_id === s.id && a.ready_at <= now)
          .map((a) => row({ at: a.ready_at, label: "Analysis finished", actor: null, action: "ai_review_completed", resource_type: "ai_review", resource_id: a.review_id }));
    const comments = db.comments
      .filter((c) => c.submission_id === s.id)
      .map((c) =>
        row({
          at: c.created_at,
          label: c.comment_type === "additional_documents_request" ? "Additional documents requested" : c.comment_type === "additional_documents_response" ? "Replied with documents" : "Comment added",
          actor: c.author_id,
          action: c.comment_type === "additional_documents_request" ? "additional_documents_requested" : "comment_added",
          resource_type: "submission_comment",
          resource_id: c.id,
          message: c.comment,
          comment_id: c.id,
          comment_type: c.comment_type,
          responds_to_comment_id: c.responds_to_comment_id,
        }),
      );
    const uploads = documentsOf(s.id).map((d) => {
      const comment = d.comment_id ? db.comments.find((c) => c.id === d.comment_id) : undefined;
      return row({
        at: d.uploaded_at,
        label: "Document uploaded",
        actor: d.uploaded_by,
        action: "document_uploaded",
        resource_type: "document",
        resource_id: d.id,
        message: d.filename,
        comment_id: comment?.id ?? null,
        comment_type: comment?.comment_type ?? null,
        responds_to_comment_id: comment?.responds_to_comment_id ?? null,
      });
    });
    return [...events, ...finished, ...comments, ...uploads].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  });

  // --- Documents: the file itself never leaves the browser --------------------------------------------

  route("GET", `/submissions/${ID}/documents`, ([id], _r, user) => documentsOf(findSubmission(id, user).id).map(documentResponse));
  route("POST", `/submissions/${ID}/documents`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const request = body as DocumentBatchUploadRequest & { submission_comment_id?: string | null };
    // A note sent with the batch becomes a comment linked to every file in it (live API, demo guide
    // §6): a reply to the desk's request when it names one, otherwise a general note.
    const note = request.comment?.trim();
    const respondsTo = request.responds_to_comment_id
      ? desk().comments.find((c) => c.id === request.responds_to_comment_id && c.submission_id === s.id)
      : undefined;
    let commentId = request.submission_comment_id ?? null;
    if (note) {
      const comment = { id: uuid(), submission_id: s.id, author_id: user.id, comment: note, comment_type: (respondsTo ? "additional_documents_response" : "general") as SubmissionCommentType, responds_to_comment_id: respondsTo?.id ?? null, created_at: nowIso() };
      desk().comments.push(comment);
      commentId = comment.id;
    }
    const uploaded = request.documents.map((file) => {
      const d: DbDocument = {
        id: uuid(),
        submission_id: s.id,
        filename: file.filename,
        content_type: file.content_type,
        size_bytes: file.size_bytes,
        uploaded_at: nowIso(),
        uploaded_by: user.id,
        comment_id: commentId,
      };
      desk().documents.push(d);
      return { document: documentResponse(d), upload_url: `mock://upload/${d.id}`, upload_fields: {} };
    });
    if (s.status === "draft") s.status = "submitted";
    event(s.id, `${uploaded.length} document${uploaded.length === 1 ? "" : "s"} uploaded`, user.id, "upload", "document");
    touch(s);
    saveDb();
    return { documents: uploaded };
  });

  // --- Analysis runs (the VRI from the documents) -------------------------------------------------------

  route("POST", `/submissions/${ID}/ai-reviews/retry`, ([id], { body }, user) => {
    requireDesk();
    const s = findSubmission(id, user);
    if (s.risk_scoring_required && !s.vri_unlocked_at)
      fail(409, "Approve the risk score and click Generate VRI first.", "risk_scoring_incomplete");
    const request = (body ?? {}) as AIReviewRetryRequest;
    const started = Date.now();
    const analysis: DbAnalysis = {
      id: uuid(),
      review_id: uuid(),
      submission_id: s.id,
      provider: request.force_provider === "self_hosted" ? "self_hosted" : "bedrock",
      kind: "documents",
      calculation_id: null,
      started_at: new Date(started).toISOString(),
      ready_at: new Date(started + ANALYSIS_MS).toISOString(),
      review_status: "generated",
      selected_at: null,
    };
    desk().analyses.push(analysis);
    s.status = "ai_processing";
    event(s.id, "VRI analysis started", user.id, "analyse", "ai_review");
    touch(s);
    saveDb();
    return { id: analysis.id, submission_id: s.id, status: "processing", provider: analysis.provider, routing_reason: null, confidence_score: null, result: null, created_at: analysis.started_at };
  });
  route("GET", `/submissions/${ID}/ai-reviews`, ([id], _r, user) => {
    const s = findSubmission(id, user);
    const now = nowIso();
    return desk()
      .analyses.filter((a) => a.submission_id === s.id && a.ready_at <= now)
      .sort((a, b) => b.ready_at.localeCompare(a.ready_at))
      .map(reviewResponse);
  });
  route("POST", `/ai-reviews/${ID}/select`, ([reviewId], _r, user) => {
    requireDesk();
    const analysis = desk().analyses.find((a) => a.review_id === reviewId);
    if (!analysis || analysis.ready_at > nowIso()) fail(404, "Analysis not found.");
    const s = findSubmission(analysis.submission_id, user);
    if (s.risk_scoring_required && !s.vri_unlocked_at)
      fail(409, "Approve the risk score and click Generate VRI first.", "risk_scoring_incomplete");
    if (analysis.review_status !== "generated") fail(400, "This analysis has already been used.");
    const report = reportFromReview(analysis);
    event(s.id, "VRI report created", user.id, "select", "report");
    saveDb();
    return reportResponse(report);
  });

  // --- Reports ------------------------------------------------------------------------------------------------

  route("GET", `/submissions/${ID}/report`, ([id], _r, user) => {
    const report = reportOf(findSubmission(id, user).id);
    if (!report) fail(404, "No report for this submission yet.");
    return reportResponse(report);
  });
  route("GET", `/reports/${ID}`, ([id], _r, user) => reportResponse(findReport(id, user)));
  route("PATCH", `/reports/${ID}/sections/${ID}`, ([id, sectionId], { body }, user) => {
    requireDesk();
    const report = findReport(id, user);
    if (report.status !== "draft" && report.status !== "in_review") fail(409, "This report can no longer be edited.");
    const section = report.sections.find((x) => x.id === sectionId);
    if (!section) fail(404, "Section not found.");
    section.content = (body as { content: string }).content;
    section.is_ai_generated = false;
    report.current_version_number += 1;
    report.updated_at = nowIso();
    saveDb();
    return reportResponse(report);
  });
  const decide = (decision: "approved" | "rejected") => ([id]: string[], { body }: { body: unknown }, user: DeskUser) => {
    requireDesk();
    const report = findReport(id, user);
    if (report.status !== "draft" && report.status !== "in_review") fail(409, "This report has already been decided.");
    report.status = decision;
    report.updated_at = nowIso();
    const approval = { id: uuid(), report_id: report.id, reviewer_id: user.id, decision, comments: (body as { comments?: string | null } | null)?.comments ?? null, decided_at: nowIso() };
    desk().approvals.push(approval);
    const s = desk().submissions.find((x) => x.id === report.submission_id)!;
    s.status = decision === "approved" ? "approved" : "changes_requested";
    event(s.id, decision === "approved" ? "Report approved" : "Report rejected", user.id, decision, "report");
    touch(s);
    saveDb();
    return { ...approval, expires_at: null };
  };
  route("POST", `/reports/${ID}/approve`, decide("approved"));
  route("POST", `/reports/${ID}/reject`, decide("rejected"));
  route("GET", `/reports/${ID}/approvals`, ([id], _r, user) =>
    desk().approvals.filter((a) => a.report_id === findReport(id, user).id).map((a) => ({ ...a, expires_at: null })),
  );
  route("POST", `/reports/${ID}/publish`, ([id], _r, user) => {
    requireDesk();
    const report = findReport(id, user);
    if (report.status !== "approved") fail(409, "Approve the report before publishing it.");
    report.status = "published";
    report.published_version_number = report.current_version_number;
    report.updated_at = nowIso();
    const s = desk().submissions.find((x) => x.id === report.submission_id)!;
    s.status = "published";
    event(s.id, "Report published", user.id, "publish", "report");
    touch(s);
    saveDb();
    return reportResponse(report);
  });

  // --- Fleet rating engine (vehicles, claims experience, calculations) ----------------------------------

  route("GET", `/submissions/${ID}/vehicles`, ([id], _r, user) =>
    desk().vehicles.filter((v) => v.submission_id === findSubmission(id, user).id),
  );
  route("POST", `/submissions/${ID}/vehicles`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const vehicle = { ...(body as VehicleCreateRequest), id: uuid(), submission_id: s.id };
    desk().vehicles.push(vehicle);
    touch(s);
    saveDb();
    return vehicle;
  });
  route("DELETE", `/fleet-vehicles/${ID}`, ([id], _r, user) => {
    const db = desk();
    const vehicle = db.vehicles.find((v) => v.id === id);
    if (!vehicle) fail(404, "Vehicle not found.");
    findSubmission(vehicle.submission_id, user);
    db.vehicles = db.vehicles.filter((v) => v.id !== id);
    saveDb();
    return undefined;
  });
  route("GET", `/submissions/${ID}/claims-experience-periods`, ([id], _r, user) =>
    desk()
      .claimsPeriods.filter((p) => p.submission_id === findSubmission(id, user).id)
      .map((p) => ({ ...p, total_claims_cost: p.amount_claims_paid_ad + p.amount_claims_paid_ft + p.amount_claims_paid_tp + p.amount_claims_outstanding_ad + p.amount_claims_outstanding_ft + p.amount_claims_outstanding_tp })),
  );
  route("POST", `/submissions/${ID}/claims-experience-periods`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const period = { ...(body as ClaimsExperiencePeriodCreateRequest), id: uuid(), submission_id: s.id };
    desk().claimsPeriods.push(period);
    touch(s);
    saveDb();
    return period;
  });
  route("POST", `/submissions/${ID}/fleet-rating-calculations`, ([id], { body }, user) => {
    const s = findSubmission(id, user);
    const db = desk();
    const vehicles = db.vehicles.filter((v) => v.submission_id === s.id);
    const periods = db.claimsPeriods.filter((p) => p.submission_id === s.id);
    if (!vehicles.length) fail(422, "Add at least one vehicle first.");
    if (!periods.length) fail(422, "Add at least one claims experience period first.");
    const request = body as FleetRatingCalculationRequest;
    const now = nowIso();
    const analysis: DbAnalysis = { id: uuid(), review_id: uuid(), submission_id: s.id, provider: "bedrock", kind: "rating", calculation_id: null, started_at: now, ready_at: now, review_status: "generated", selected_at: null };
    const calc = { id: uuid(), submission_id: s.id, calculated_at: now, calculated_by: user.id, inputs_snapshot: { ...request }, result_snapshot: rate(vehicles, periods, request), ai_review_id: analysis.review_id };
    analysis.calculation_id = calc.id;
    db.analyses.push(analysis);
    db.calculations.push(calc);
    event(s.id, "Rated on the fleet rating engine", user.id, "calculate", "fleet_rating_calculation");
    touch(s);
    saveDb();
    return calc;
  });
  route("GET", `/submissions/${ID}/fleet-rating-calculations/latest`, ([id], _r, user) => {
    const s = findSubmission(id, user);
    const latest = desk()
      .calculations.filter((c) => c.submission_id === s.id)
      .sort((a, b) => b.calculated_at.localeCompare(a.calculated_at))[0];
    if (!latest) fail(404, "No calculation yet.");
    return latest;
  });

  // --- Releasing the VRI once the risk score is approved --------------------------------------------------

  route("POST", `/submissions/${ID}/generate-vri`, ([id], _r, user) => {
    requireDesk();
    const s = findSubmission(id, user);
    const risk = riskScoreOf(s.id);
    if (risk?.status !== "approved") fail(409, "Approve the risk score first.");
    if (!s.vri_unlocked_at) {
      s.vri_unlocked_at = nowIso();
      event(s.id, "Generate VRI chosen", user.id, "generate_vri", "risk_assessment");
    }
    // The fleet rating engine path: the VRI report comes straight from the latest calculation.
    let reportCreated = false;
    const db = desk();
    const latest = db.calculations.filter((c) => c.submission_id === s.id).sort((a, b) => b.calculated_at.localeCompare(a.calculated_at))[0];
    const analysis = latest && db.analyses.find((a) => a.review_id === latest.ai_review_id);
    if (analysis && analysis.review_status === "generated" && !reportOf(s.id)) {
      reportFromReview(analysis);
      event(s.id, "VRI report created", user.id, "select", "report");
      reportCreated = true;
    }
    touch(s);
    saveDb();
    return { submission: submissionResponse(s), report_created: reportCreated };
  });

}
