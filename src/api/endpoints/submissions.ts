import { apiFetch } from "@/api/client";
import type {
  CommentCreateRequest,
  ProductLine,
  Submission,
  SubmissionComment,
  SubmissionAudience, SubmissionCreateRequest,
  SubmissionListResponse,
  SubmissionStatus,
  SubmissionUpdateRequest,
  TimelineEvent,
} from "@/api/types";

/**
 * POST /api/v1/submissions — "Compare Documents" action.
 *
 * Resolved 2026-07-29 (ADR-0004, "open workflow RBAC for the POC phase"): omitting `broker_id`
 * now resolves it to the calling user's own user id, for any company role (Broker, Underwriter,
 * Company Admin) — the previous throwaway-Broker-invite fallback this function used is no longer
 * needed and has been removed. Super Admin still can't call this (no company context to create
 * the submission under), but that's out of scope here — the app never lets a Super Admin reach
 * this screen (see `RequireRole` on the `/dashboard`/`/submissions/:id` routes).
 *
 * `productLine` (added 2026-08-03, demo guide §6a) defaults to `personal_motor` server-side when
 * omitted — pass `"haulage_fleet"` for the "New Fleet Submission" action (§6b Screen 1).
 *
 * `insuredCompanyName`/`insuredCompanyNumber` (added 2026-08-12, Broker workflow review) — the
 * prospective insured's own name/registration number, captured upfront on a Broker's "Get New
 * Quote" flow before any document upload. Real `Submission`/`SubmissionCreateRequest` fields —
 * this replaced an earlier stopgap that composed the same two values into `notes`.
 *
 * `brokerId`/`brokerContactId` (2026-09-08/2026-09-10/2026-09-11, demo guide §2d) — an
 * Underwriter/Company Admin creating the quote "on behalf of" a broker
 * (`CompanyDetailsStep`'s single combined broker picker, `src/features/brokers/`) resolves to
 * exactly one of these, never both: `brokerId` when a real, login-capable broker `User` was
 * picked (ownership — that broker can see the submission themselves, ADR-0004), or
 * `brokerContactId` when a Broker Directory contact was picked (`broker_contact_id`, purely
 * descriptive attribution — see `Broker` in `api/types.ts`). Both omitted resolves `broker_id` to
 * the calling user's own user id, same as a Broker's own "Get New Quote" flow (ADR-0004).
 */
export function createSubmission(
  notes?: string,
  productLine?: ProductLine,
  insuredCompanyName?: string,
  insuredCompanyNumber?: string,
  brokerId?: string,
  brokerContactId?: string,
  sendTo?: SubmissionAudience,
  insurerIds?: string[],
): Promise<Submission> {
  const payload: SubmissionCreateRequest = {
    send_to: sendTo,
    insurer_ids: sendTo === "everyone" ? insurerIds : undefined,
    // Optional in the spec; no placeholder text, it would show as the submission's title.
    notes,
    product_line: productLine ?? "personal_motor",
    insured_company_name: insuredCompanyName,
    insured_company_number: insuredCompanyNumber,
    broker_id: brokerId,
    broker_contact_id: brokerContactId,
  };
  return apiFetch<Submission>("/submissions", { method: "POST", body: payload });
}

export function getSubmission(submissionId: string): Promise<Submission> {
  return apiFetch<Submission>(`/submissions/${submissionId}`);
}

/**
 * PATCH /api/v1/submissions/{id} — edit submission metadata (`notes`/`insured_company_name`/
 * `insured_company_number`). Used to backfill `insured_company_name`/`insured_company_number`
 * once AI analysis extracts them (`structured_summary.company_details`), for a submission created
 * without them via `CompanyDetailsStep`'s "Skip" option. Per the spec, a Broker may only call this
 * while the submission is still `draft` — by the time a report with `structured_summary` exists
 * it never is, so a Broker-initiated backfill attempt is expected to 403; callers must treat this
 * as a best-effort call and swallow that failure rather than surfacing it as a user-facing error.
 */
export function updateSubmission(
  submissionId: string,
  payload: SubmissionUpdateRequest,
): Promise<Submission> {
  return apiFetch<Submission>(`/submissions/${submissionId}`, { method: "PATCH", body: payload });
}

export interface ListSubmissionsParams {
  status?: SubmissionStatus;
  company_id?: string;
  broker_id?: string;
  underwriter_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

/**
 * GET /api/v1/submissions — the enriched, paginated list (demo guide §5a, added 2026-08-19).
 * RBAC already scopes results server-side (Super Admin: all; Company Admin/Underwriter: own
 * company, all brokers; Broker: own only), so no caller-supplied scoping filter is required for
 * the dashboard's "Your submissions" list — only `page`/`page_size` are used there today.
 * Deliberately does NOT accept a free-text `q` param — the spec documents one on this endpoint,
 * but the demo guide confirms it isn't actually implemented server-side; omit it rather than send
 * a parameter that silently does nothing.
 */
export function listSubmissions(params: ListSubmissionsParams = {}): Promise<SubmissionListResponse> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) query.set(key, String(value));
  }
  const qs = query.toString();
  return apiFetch<SubmissionListResponse>(`/submissions${qs ? `?${qs}` : ""}`);
}

/**
 * GET /api/v1/submissions/{id}/comments — the flat comment list (demo guide §6c). Oldest first;
 * carries `comment_type`/`responds_to_comment_id` but only the raw `author_id`, not a resolved
 * name — prefer `getSubmissionTimeline` for anything rendered as a thread UI.
 */
export function getSubmissionComments(submissionId: string): Promise<SubmissionComment[]> {
  return apiFetch<SubmissionComment[]>(`/submissions/${submissionId}/comments`);
}

/**
 * POST /api/v1/submissions/{id}/comments — post a general comment on the underwriter/broker
 * communication thread (demo guide §6c). `comment_type` defaults to `general` server-side when
 * omitted — this app only ever sends `general` here, since `additional_documents_request`/
 * `additional_documents_response` are set automatically by `requestAdditionalDocuments`/
 * `batchUploadDocuments` respectively, not posted directly through this endpoint.
 */
export function postSubmissionComment(
  submissionId: string,
  payload: CommentCreateRequest,
): Promise<SubmissionComment> {
  return apiFetch<SubmissionComment>(`/submissions/${submissionId}/comments`, {
    method: "POST",
    body: payload,
  });
}

/**
 * GET /api/v1/submissions/{id}/timeline — the enriched chronological thread (demo guide §6c):
 * comments, document requests/uploads, and report actions, with author name/role and
 * message/filename already resolved. Oldest first. A Broker's view is already narrowed
 * server-side to exclude internal underwriting moments (AI review completion, report
 * approve/reject) — this frontend doesn't need to filter anything further.
 */
export function getSubmissionTimeline(submissionId: string): Promise<TimelineEvent[]> {
  return apiFetch<TimelineEvent[]>(`/submissions/${submissionId}/timeline`);
}

/**
 * PATCH /api/v1/submissions/{id}/status — the 11-state lifecycle transition endpoint. The API
 * has no DELETE for a submission; used here to move a submission to `archived` as this app's
 * "Delete" action (a soft-remove-from-view, same soft-delete precedent as documents/companies
 * elsewhere in this spec — nothing transitions out of `archived`, per the spec's own note).
 */
export function updateSubmissionStatus(
  submissionId: string,
  status: SubmissionStatus,
): Promise<Submission> {
  return apiFetch<Submission>(`/submissions/${submissionId}/status`, {
    method: "PATCH",
    body: { status },
  });
}

/**
 * POST /api/v1/submissions/{id}/request-additional-documents — distinct from rejecting/replacing
 * an existing document (that's `POST /reports/{id}/reject`, `reports.ts`): this asks for documents
 * that were never uploaded at all. Any company role, own submission/company (ADR-0004).
 * Transitions `Submission.status` to `documents_pending` — the one real, frontend-triggered value
 * that field can now hold (`workspaceSteps.ts`/`fleetWorkspaceSteps.ts` read it back for that
 * reason). The response itself has no field for the `reason` text (CLAUDE.md §7), but as of
 * 2026-08-19 the backend now also writes `reason` as a `SubmissionComment`
 * (`comment_type: additional_documents_request`) — so it's readable again via
 * `getSubmissionComments`/`getSubmissionTimeline`, just not on this call's own response.
 */
export function requestAdditionalDocuments(submissionId: string, reason: string): Promise<Submission> {
  return apiFetch<Submission>(`/submissions/${submissionId}/request-additional-documents`, {
    method: "POST",
    body: { reason },
  });
}

/**
 * POST /submissions/{id}/generate-vri — the placement desk releases the VRI once the submission's
 * risk score is approved (2026-11-17, mock API). On the fleet rating engine path the VRI report is
 * created straight from the latest calculation (`report_created`).
 */
export function generateVri(submissionId: string): Promise<{ submission: Submission; report_created: boolean }> {
  return apiFetch<{ submission: Submission; report_created: boolean }>(`/submissions/${submissionId}/generate-vri`, {
    method: "POST",
  });
}
