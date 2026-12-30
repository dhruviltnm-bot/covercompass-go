import { apiFetch } from "@/api/client";
import type {
  Approval,
  ApprovalDecisionRequest,
  Report,
  ReportSectionUpdateRequest,
} from "@/api/types";
import { ApiError } from "@/lib/errors";

/**
 * POST /api/v1/ai-reviews/{id}/select — get-or-creates the submission's one report. A second
 * call on an existing report adds a new version and resets status to draft (demo guide §8).
 */
export function selectAiReview(aiReviewId: string): Promise<Report> {
  return apiFetch<Report>(`/ai-reviews/${aiReviewId}/select`, { method: "POST" });
}

/**
 * GET /api/v1/submissions/{id}/report — look up a submission's report without already knowing
 * `reportId`. Returns `null` (not throwing) on 404, since "no report yet" is an expected state
 * for the workspace's step-derivation logic, not an error to surface.
 */
export async function getSubmissionReport(submissionId: string): Promise<Report | null> {
  try {
    return await apiFetch<Report>(`/submissions/${submissionId}/report`);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}

export function getReport(reportId: string): Promise<Report> {
  return apiFetch<Report>(`/reports/${reportId}`);
}

/** PATCH /api/v1/reports/{id}/sections/{sectionId} — every edit resets status to draft. */
export function updateReportSection(
  reportId: string,
  sectionId: string,
  payload: ReportSectionUpdateRequest,
): Promise<Report> {
  return apiFetch<Report>(`/reports/${reportId}/sections/${sectionId}`, {
    method: "PATCH",
    body: payload,
  });
}

export function approveReport(
  reportId: string,
  payload: ApprovalDecisionRequest = {},
): Promise<Approval> {
  return apiFetch<Approval>(`/reports/${reportId}/approve`, {
    method: "POST",
    body: payload,
  });
}

/** POST /api/v1/reports/{id}/reject — decline a report / request changes; same body shape as approve. */
export function rejectReport(
  reportId: string,
  payload: ApprovalDecisionRequest = {},
): Promise<Approval> {
  return apiFetch<Approval>(`/reports/${reportId}/reject`, {
    method: "POST",
    body: payload,
  });
}

/**
 * GET /api/v1/reports/{id}/approvals — added 2026-08-12 (Broker workflow review): the authoritative,
 * durably-retrievable history of every approve/reject decision on a report, including each
 * decision's `comments` — closes the gap where a rejection's reason was previously only ever
 * visible in reject()'s own immediate response, unreadable again by anyone (in particular, the
 * submission's own Broker checking back later) afterwards.
 */
export function getReportApprovals(reportId: string): Promise<Approval[]> {
  return apiFetch<Approval[]>(`/reports/${reportId}/approvals`);
}

export function publishReport(reportId: string): Promise<Report> {
  return apiFetch<Report>(`/reports/${reportId}/publish`, { method: "POST" });
}
