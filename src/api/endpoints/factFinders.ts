import { apiFetch } from "@/api/client";
import type {
  FactFinder,
  FactFinderAnswerUpdateRequest,
  FactFinderCreateRequest,
  FactFinderDocument,
  FactFinderListResponse,
  FactFinderTemplate,
  FactFinderTemplateCreateRequest,
  FactFinderTemplateListResponse,
  TemplateScoringUpdateRequest,
} from "@/api/types";

/** Fact Finder Autofill (2026-11-11). Served by the demo's mock API only (`src/mock/`). */

export function listTemplates(): Promise<FactFinderTemplateListResponse> {
  return apiFetch<FactFinderTemplateListResponse>("/fact-finder-templates");
}

export function uploadTemplate(payload: FactFinderTemplateCreateRequest): Promise<FactFinderTemplate> {
  return apiFetch<FactFinderTemplate>("/fact-finder-templates", { method: "POST", body: payload });
}

export function updateTemplate(templateId: string, payload: { name?: string; is_default?: boolean }): Promise<FactFinderTemplate> {
  return apiFetch<FactFinderTemplate>(`/fact-finder-templates/${templateId}`, { method: "PATCH", body: payload });
}

export function deleteTemplate(templateId: string): Promise<void> {
  return apiFetch<void>(`/fact-finder-templates/${templateId}`, { method: "DELETE" });
}

export function listFactFinders(): Promise<FactFinderListResponse> {
  return apiFetch<FactFinderListResponse>("/fact-finders");
}

export function getFactFinder(factFinderId: string): Promise<FactFinder> {
  return apiFetch<FactFinder>(`/fact-finders/${factFinderId}`);
}

export function createFactFinder(payload: FactFinderCreateRequest): Promise<FactFinder> {
  return apiFetch<FactFinder>("/fact-finders", { method: "POST", body: payload });
}

export function updateFactFinderAnswer(
  factFinderId: string,
  questionId: string,
  payload: FactFinderAnswerUpdateRequest,
): Promise<FactFinder> {
  return apiFetch<FactFinder>(`/fact-finders/${factFinderId}/answers/${encodeURIComponent(questionId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function addFactFinderDocuments(factFinderId: string, documents: FactFinderDocument[]): Promise<FactFinder> {
  return apiFetch<FactFinder>(`/fact-finders/${factFinderId}/documents`, { method: "POST", body: { documents } });
}

export function finaliseFactFinder(factFinderId: string): Promise<FactFinder> {
  return apiFetch<FactFinder>(`/fact-finders/${factFinderId}/finalise`, { method: "POST" });
}

export function reopenFactFinder(factFinderId: string): Promise<FactFinder> {
  return apiFetch<FactFinder>(`/fact-finders/${factFinderId}/reopen`, { method: "POST" });
}

export function deleteFactFinder(factFinderId: string): Promise<void> {
  return apiFetch<void>(`/fact-finders/${factFinderId}`, { method: "DELETE" });
}

/** Risk Scoring (2026-11-12): each question's expected answer and points, and the score bands. */
export function updateTemplateScoring(templateId: string, payload: TemplateScoringUpdateRequest): Promise<FactFinderTemplate> {
  return apiFetch<FactFinderTemplate>(`/fact-finder-templates/${templateId}/scoring`, { method: "PUT", body: payload });
}
