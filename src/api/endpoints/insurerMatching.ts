import { apiFetch } from "@/api/client";
import type { AppetiteGuide, AppetiteGuideCreateRequest, AppetiteGuideListResponse, InsurerMatchResult } from "@/api/types";

/** Insurer Matching and appetite guides (2026-11-13). Served by the demo's mock API only (`src/mock/`). */
export function listAppetiteGuides(): Promise<AppetiteGuideListResponse> {
  return apiFetch<AppetiteGuideListResponse>("/appetite-guides");
}

export function createAppetiteGuide(payload: AppetiteGuideCreateRequest): Promise<AppetiteGuide> {
  return apiFetch<AppetiteGuide>("/appetite-guides", { method: "POST", body: payload });
}

export function deleteAppetiteGuide(guideId: string): Promise<void> {
  return apiFetch<void>(`/appetite-guides/${guideId}`, { method: "DELETE" });
}

/** The last match run for a client, or null if it hasn't been matched yet. */
export function getInsurerMatches(clientId: string): Promise<InsurerMatchResult | null> {
  return apiFetch<InsurerMatchResult | null>(`/insurer-matches/${clientId}`);
}

export function runInsurerMatching(clientId: string): Promise<InsurerMatchResult> {
  return apiFetch<InsurerMatchResult>(`/insurer-matches/${clientId}/run`, { method: "POST" });
}

export function setShortlisted(clientId: string, guideId: string, shortlisted: boolean): Promise<InsurerMatchResult> {
  return apiFetch<InsurerMatchResult>(`/insurer-matches/${clientId}/shortlist/${guideId}`, { method: "POST", body: { shortlisted } });
}
