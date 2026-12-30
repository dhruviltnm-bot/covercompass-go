import { apiFetch } from "@/api/client";
import type {
  FactFinderCategory,
  FactFinderComparison,
  FactFinderComparisonCreateRequest,
  FactFinderComparisonDocument,
  FactFinderComparisonList,
  FactFinderComparisonReport,
  FactFinderDocumentUploadRequest,
  FactFinderDocumentUploadResponse,
} from "@/api/types";

/**
 * Fact Finder Checker (2026-11-20, the live platform's Fact Finder comparison, demo guide §6e):
 * compares a broker's fact finder with one of the organisation's own fact finder templates. Its own
 * record, not a submission. The placement desk's only; on the mock API (`mock/factFinderComparisons.ts`).
 */
const BASE = "/fact-finder-comparisons";

/** POST /fact-finder-comparisons — Screen 1. Returns the comparison as `draft`. */
export function createComparison(
  payload: FactFinderComparisonCreateRequest,
): Promise<FactFinderComparison> {
  return apiFetch<FactFinderComparison>(BASE, { method: "POST", body: payload });
}

/** GET /fact-finder-comparisons — newest first. */
export function listComparisons(
  params: { page?: number; page_size?: number } = {},
): Promise<FactFinderComparisonList> {
  const search = new URLSearchParams();
  if (params.page) search.set("page", String(params.page));
  if (params.page_size) search.set("page_size", String(params.page_size));
  const query = search.toString() ? `?${search.toString()}` : "";
  return apiFetch<FactFinderComparisonList>(`${BASE}${query}`);
}

/** GET /fact-finder-comparisons/{id} — the poll target after `run`. */
export function getComparison(comparisonId: string): Promise<FactFinderComparison> {
  return apiFetch<FactFinderComparison>(`${BASE}/${comparisonId}`);
}

/** DELETE /fact-finder-comparisons/{id} — soft delete; 409 while running. */
export function deleteComparison(comparisonId: string): Promise<void> {
  return apiFetch<void>(`${BASE}/${comparisonId}`, { method: "DELETE" });
}

/**
 * POST /fact-finder-comparisons/{id}/documents — presigned S3 targets, same shape as submission
 * documents. `question_list` (one file; replaces any earlier one) is the Fact Finder to compare;
 * `context` files are kept for reference only. A `.doc`/`.xls` question list 400s with a
 * "re-save the file" `detail`, shown to the user as-is.
 */
export function registerComparisonDocuments(
  comparisonId: string,
  payload: FactFinderDocumentUploadRequest,
): Promise<FactFinderDocumentUploadResponse> {
  return apiFetch<FactFinderDocumentUploadResponse>(`${BASE}/${comparisonId}/documents`, {
    method: "POST",
    body: payload,
  });
}

/** GET /fact-finder-comparisons/{id}/documents — current files, each with a short-lived download URL. */
export function listComparisonDocuments(
  comparisonId: string,
): Promise<FactFinderComparisonDocument[]> {
  return apiFetch<FactFinderComparisonDocument[]>(`${BASE}/${comparisonId}/documents`);
}

/**
 * POST /fact-finder-comparisons/{id}/run — 202 `processing`; 400 with no question list; 409 if
 * already running. `templateId` checks it against another template from this run on.
 */
export function runComparison(comparisonId: string, templateId?: string): Promise<FactFinderComparison> {
  return apiFetch<FactFinderComparison>(`${BASE}/${comparisonId}/run`, {
    method: "POST",
    body: templateId ? { template_id: templateId } : {},
  });
}

/** GET /fact-finder-comparisons/{id}/report — the latest completed run. Empty `rows` before the first. */
export function getComparisonReport(
  comparisonId: string,
  category: FactFinderCategory | "all" = "all",
): Promise<FactFinderComparisonReport> {
  return apiFetch<FactFinderComparisonReport>(
    `${BASE}/${comparisonId}/report?category=${category}`,
  );
}
