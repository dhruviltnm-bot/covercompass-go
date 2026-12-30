import { apiFetch } from "@/api/client";
import type {
  CoverCheck,
  CoverCheckCreateRequest,
  CoverCheckListResponse,
  CoverPolicy,
} from "@/api/types";

/** Cover Adequacy Checker (2026-11-25). Served by the demo's mock API only (`src/mock/`). */
export function listCoverChecks(): Promise<CoverCheckListResponse> {
  return apiFetch<CoverCheckListResponse>("/cover-checks");
}

export function getCoverCheck(id: string): Promise<CoverCheck> {
  return apiFetch<CoverCheck>(`/cover-checks/${id}`);
}

export function createCoverCheck(payload: CoverCheckCreateRequest): Promise<CoverCheck> {
  return apiFetch<CoverCheck>("/cover-checks", { method: "POST", body: payload });
}

export function saveCoverPolicies(id: string, policies: CoverPolicy[]): Promise<CoverCheck> {
  return apiFetch<CoverCheck>(`/cover-checks/${id}/policies`, { method: "PUT", body: { policies } });
}

export function addCoverDocuments(
  id: string,
  policies: CoverPolicy[],
  documents: CoverCheckCreateRequest["documents"],
): Promise<CoverCheck> {
  return apiFetch<CoverCheck>(`/cover-checks/${id}/documents`, {
    method: "POST",
    body: { policies, documents },
  });
}

export function confirmCoverPolicies(id: string, policies: CoverPolicy[]): Promise<CoverCheck> {
  return apiFetch<CoverCheck>(`/cover-checks/${id}/confirm`, { method: "POST", body: { policies } });
}

export function reopenCoverCheck(id: string): Promise<CoverCheck> {
  return apiFetch<CoverCheck>(`/cover-checks/${id}/reopen`, { method: "POST" });
}

export function deleteCoverCheck(id: string): Promise<void> {
  return apiFetch<void>(`/cover-checks/${id}`, { method: "DELETE" });
}
