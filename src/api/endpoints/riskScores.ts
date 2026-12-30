import { apiFetch } from "@/api/client";
import type { RiskScoreCreateRequest, RiskScoreListResponse, RiskScoreRecord } from "@/api/types";

/** Risk Scoring against the broker's own templates (2026-11-12). Served by the demo's mock API only. */

export function listRiskScores(): Promise<RiskScoreListResponse> {
  return apiFetch<RiskScoreListResponse>("/risk-scores");
}

export function getRiskScore(id: string): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>(`/risk-scores/${id}`);
}

export function createRiskScore(payload: RiskScoreCreateRequest): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>("/risk-scores", { method: "POST", body: payload });
}

export function updateRiskScoreAnswer(id: string, questionId: string, value: string | null): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>(`/risk-scores/${id}/answers/${encodeURIComponent(questionId)}`, {
    method: "PATCH",
    body: { value },
  });
}

export function rescoreRiskScore(id: string): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>(`/risk-scores/${id}/rescore`, { method: "POST" });
}

export function approveRiskScore(id: string): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>(`/risk-scores/${id}/approve`, { method: "POST" });
}

export function reopenRiskScore(id: string): Promise<RiskScoreRecord> {
  return apiFetch<RiskScoreRecord>(`/risk-scores/${id}/reopen`, { method: "POST" });
}

export function deleteRiskScore(id: string): Promise<void> {
  return apiFetch<void>(`/risk-scores/${id}`, { method: "DELETE" });
}
