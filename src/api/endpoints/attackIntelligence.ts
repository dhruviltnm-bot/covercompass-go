import { apiFetch } from "@/api/client";
import type { AttackAnalysis, AttackAnalysisCreateRequest, AttackAnalysisListResponse } from "@/api/types";

/** Attack Intelligence (2026-11-13). Served by the demo's mock API only (`src/mock/`). */
export function listAttackAnalyses(): Promise<AttackAnalysisListResponse> {
  return apiFetch<AttackAnalysisListResponse>("/attack-analyses");
}

export function getAttackAnalysis(id: string): Promise<AttackAnalysis> {
  return apiFetch<AttackAnalysis>(`/attack-analyses/${id}`);
}

export function createAttackAnalysis(payload: AttackAnalysisCreateRequest): Promise<AttackAnalysis> {
  return apiFetch<AttackAnalysis>("/attack-analyses", { method: "POST", body: payload });
}

export function updateTalkingPoint(id: string, pointId: string, text: string): Promise<AttackAnalysis> {
  return apiFetch<AttackAnalysis>(`/attack-analyses/${id}/points/${pointId}`, {
    method: "PATCH",
    body: { broker_talking_point: text },
  });
}

export function deleteAttackAnalysis(id: string): Promise<void> {
  return apiFetch<void>(`/attack-analyses/${id}`, { method: "DELETE" });
}
