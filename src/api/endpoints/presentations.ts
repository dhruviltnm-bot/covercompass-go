import { apiFetch } from "@/api/client";
import type {
  Presentation,
  PresentationCreateRequest,
  PresentationDocumentCategory,
  PresentationDocumentInput,
  PresentationInformation,
  PresentationItemUpdateRequest,
  PresentationListResponse,
} from "@/api/types";

/** Presentation Builder (2026-11-25). Served by the demo's mock API only (`src/mock/`). */
export function listPresentations(): Promise<PresentationListResponse> {
  return apiFetch<PresentationListResponse>("/presentations");
}

export function getPresentation(id: string): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}`);
}

export function createPresentation(payload: PresentationCreateRequest): Promise<Presentation> {
  return apiFetch<Presentation>("/presentations", { method: "POST", body: payload });
}

export function updatePresentation(
  id: string,
  payload: PresentationInformation,
): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}`, { method: "PATCH", body: payload });
}

export function addPresentationDocuments(
  id: string,
  documents: PresentationDocumentInput[],
): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}/documents`, {
    method: "POST",
    body: { documents },
  });
}

export function categorisePresentationDocument(
  id: string,
  documentId: string,
  category: PresentationDocumentCategory,
): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}/documents/${documentId}`, {
    method: "PATCH",
    body: { category },
  });
}

export function removePresentationDocument(id: string, documentId: string): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function buildPresentation(id: string): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}/build`, { method: "POST" });
}

export function updatePresentationItem(
  id: string,
  itemId: string,
  payload: PresentationItemUpdateRequest,
): Promise<Presentation> {
  return apiFetch<Presentation>(`/presentations/${id}/items/${itemId}`, {
    method: "PATCH",
    body: payload,
  });
}

export function deletePresentation(id: string): Promise<void> {
  return apiFetch<void>(`/presentations/${id}`, { method: "DELETE" });
}
