import { apiFetch } from "@/api/client";
import { normalizeEmail } from "@/lib/utils";
import type { TeamInviteRequest, TeamMemberUpdateRequest, TeamOverview } from "@/api/types";

/** Team and Permissions (2026-11-13; one list, no teams, since 2026-11-18). Served by the demo's mock API only (`src/mock/`). */
export function getTeam(): Promise<TeamOverview> {
  return apiFetch<TeamOverview>("/team");
}

export function inviteTeamMember(payload: TeamInviteRequest): Promise<TeamOverview> {
  return apiFetch<TeamOverview>("/team/invites", { method: "POST", body: { ...payload, email: normalizeEmail(payload.email) } });
}

export function resendInvite(inviteId: string): Promise<TeamOverview> {
  return apiFetch<TeamOverview>(`/team/invites/${inviteId}/resend`, { method: "POST" });
}

export function revokeInvite(inviteId: string): Promise<TeamOverview> {
  return apiFetch<TeamOverview>(`/team/invites/${inviteId}`, { method: "DELETE" });
}

export function updateTeamMember(memberId: string, payload: TeamMemberUpdateRequest): Promise<TeamOverview> {
  return apiFetch<TeamOverview>(`/team/members/${memberId}`, { method: "PATCH", body: payload });
}
