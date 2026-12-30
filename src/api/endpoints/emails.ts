import { apiFetch } from "@/api/client";
import type { EmailCreateRequest, EmailDraft, EmailDraftRequest, SentEmail, SentEmailListResponse } from "@/api/types";

/** Email Integration (2026-11-17). Mock API only: emails are recorded, never sent. */
export function listEmails(): Promise<SentEmailListResponse> {
  return apiFetch<SentEmailListResponse>("/emails");
}

export function draftEmail(payload: EmailDraftRequest): Promise<EmailDraft> {
  return apiFetch<EmailDraft>("/emails/draft", { method: "POST", body: payload });
}

export function sendEmail(payload: EmailCreateRequest): Promise<SentEmail> {
  return apiFetch<SentEmail>("/emails", { method: "POST", body: payload });
}

export function deleteEmail(id: string): Promise<void> {
  return apiFetch<void>(`/emails/${id}`, { method: "DELETE" });
}
