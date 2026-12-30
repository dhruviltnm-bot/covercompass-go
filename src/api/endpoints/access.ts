import { apiFetch } from "@/api/client";
import type { AcceptInviteRequest, InvitePreview, LoginResponse, MyAccess } from "@/api/types";

/** Who the signed-in person is and what they can use (2026-11-17, mock API only). */
export function getMyAccess(): Promise<MyAccess> {
  return apiFetch<MyAccess>("/me/access");
}

/** Who an invite link is for, before they choose a password. No sign-in needed. */
export function getInvite(token: string): Promise<InvitePreview> {
  return apiFetch<InvitePreview>(`/auth/invites/${encodeURIComponent(token)}`, { auth: false });
}

/** First sign-in from an invite link: answers like sign-in. */
export function acceptInviteLink(payload: AcceptInviteRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/accept-invite", {
    method: "POST",
    body: payload,
    auth: false,
  });
}
