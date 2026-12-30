import { apiFetch } from "@/api/client";
import type {
  ComparisonChecklist,
  ComparisonChecklistListResponse,
  ComparisonStage,
  Placement,
  PlacementListResponse,
} from "@/api/types";

/**
 * Quote comparisons ("placements", 2026-11-10; three-stage check 2026-11-11) and the comparison
 * checklists in Settings. Served by the demo's mock API only (`src/mock/`).
 */
export function listPlacements(): Promise<PlacementListResponse> {
  return apiFetch<PlacementListResponse>("/placements");
}

export function getPlacement(placementId: string): Promise<Placement> {
  return apiFetch<Placement>(`/placements/${placementId}`);
}

/** Starts a comparison from the insurers' quote documents (the files stay in the browser). */
export function createPlacement(documents: { name: string; size_bytes: number }[]): Promise<Placement> {
  return apiFetch<Placement>("/placements", { method: "POST", body: { documents } });
}

export function setStageChecked(placementId: string, stage: ComparisonStage, checked: boolean): Promise<Placement> {
  return apiFetch<Placement>(`/placements/${placementId}/stages/${stage}`, { method: "POST", body: { checked } });
}

export function signOffPlacement(placementId: string): Promise<Placement> {
  return apiFetch<Placement>(`/placements/${placementId}/sign-off`, { method: "POST" });
}

export function listChecklists(): Promise<ComparisonChecklistListResponse> {
  return apiFetch<ComparisonChecklistListResponse>("/comparison-checklists");
}

export function createChecklist(classOfBusiness: string): Promise<ComparisonChecklist> {
  return apiFetch<ComparisonChecklist>("/comparison-checklists", { method: "POST", body: { class_of_business: classOfBusiness } });
}

export function updateChecklist(checklistId: string, areas: string[]): Promise<ComparisonChecklist> {
  return apiFetch<ComparisonChecklist>(`/comparison-checklists/${checklistId}`, { method: "PUT", body: { areas } });
}

export function deleteChecklist(checklistId: string): Promise<void> {
  return apiFetch<void>(`/comparison-checklists/${checklistId}`, { method: "DELETE" });
}

/** Confirms (or unticks) one Error Checker prompt; recorded in the audit record. */
export function setPromptConfirmed(placementId: string, promptId: string, confirmed: boolean): Promise<Placement> {
  return apiFetch<Placement>(`/placements/${placementId}/prompts/${promptId}`, { method: "POST", body: { confirmed } });
}
