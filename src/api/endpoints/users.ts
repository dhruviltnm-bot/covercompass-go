import { apiFetch } from "@/api/client";
import type {
  CompanyCreateRequest,
  CompanyCreateResponse,
  CompanyListResponse,
  Invitation,
  InvitationAcceptRequest,
  InvitationCreateRequest,
  InvitationListResponse,
  InvitationStatus,
  Role,
  UserProfile,
} from "@/api/types";
import { normalizeEmail } from "@/lib/utils";

/**
 * "Users" screen data source (Super Admin only) — GET /api/v1/companies. Note: the UI relabels
 * every field here (`name` -> "Organisation Name", `email` -> "Organisation Email") at the
 * presentation layer only; this module keeps the real API shape (CLAUDE.md §5).
 */
export function listCompanies(q?: string): Promise<CompanyListResponse> {
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return apiFetch<CompanyListResponse>(`/companies${query}`);
}

/**
 * "Invite User" action (Super Admin only) — POST /api/v1/companies. Creates a new tenant and
 * auto-invites its first Company Admin; `admin_invitation_token` is the manual fallback link
 * (SES may be sandboxed) — CLAUDE.md §5 / demo guide §2. Normalizes `email` to lowercase before
 * sending, same reason as `login`/`inviteUser` below.
 */
export function createCompany(payload: CompanyCreateRequest): Promise<CompanyCreateResponse> {
  return apiFetch<CompanyCreateResponse>("/companies", {
    method: "POST",
    body: { ...payload, email: normalizeEmail(payload.email) },
  });
}

export function listPendingInvitations(params?: {
  company_id?: string;
  status?: InvitationStatus;
}): Promise<InvitationListResponse> {
  const search = new URLSearchParams();
  search.set("status", params?.status ?? "pending");
  if (params?.company_id) search.set("company_id", params.company_id);
  return apiFetch<InvitationListResponse>(`/invitations?${search.toString()}`);
}

/**
 * POST /api/v1/users/invite — Super Admin -> Company Admin/Broker (any company); Company Admin ->
 * Underwriter/Broker (own company); Underwriter -> Broker (own company). Backs "Invite broker"
 * (`useInviteBroker.ts`), its "Resend invite" reuse on the "Manage Brokers" screen, "Invite
 * Underwriter" (`useInviteUnderwriter.ts`), and "Add Broker"'s `grant_login` path
 * (`useBrokerContacts.ts`, indirectly via `POST /brokers`). Normalizes `email` to lowercase before
 * sending — case-sensitive email handling previously caused duplicate-looking users/invitations
 * for the same address in a different case.
 */
export function inviteUser(payload: InvitationCreateRequest): Promise<Invitation> {
  return apiFetch<Invitation>("/users/invite", {
    method: "POST",
    body: { ...payload, email: normalizeEmail(payload.email) },
  });
}

/** POST /api/v1/invitations/{token}/accept — no auth required (demo guide §3). */
export function acceptInvitation(
  token: string,
  payload: InvitationAcceptRequest,
): Promise<UserProfile> {
  return apiFetch<UserProfile>(`/invitations/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    body: payload,
    auth: false,
  });
}

/**
 * GET /api/v1/users — scoped to the caller's company server-side unless Super Admin. Backs the
 * "Manage Brokers" list and the dashboard's broker-name lookup; there's no `role` query param, so
 * callers filter the returned items client-side.
 */
export async function listUsers(params?: { company_id?: string; q?: string }): Promise<UserProfile[]> {
  const search = new URLSearchParams();
  if (params?.company_id) search.set("company_id", params.company_id);
  if (params?.q) search.set("q", params.q);
  const query = search.toString() ? `?${search.toString()}` : "";
  const response = await apiFetch<{ items: UserProfile[] }>(`/users${query}`);
  return response.items;
}

/**
 * PATCH /api/v1/users/{userId} — updates a user's `status`. Backs the "Activate"/"Deactivate"
 * toggle on "Manage Brokers"/"Teams" (replaces an earlier DELETE-based "Remove" action, which had
 * no way back — this can go both directions).
 */
export function updateUserStatus(userId: string, status: "active" | "deactivated"): Promise<UserProfile> {
  return apiFetch<UserProfile>(`/users/${userId}`, {
    method: "PATCH",
    body: { status },
  });
}

/**
 * PATCH /api/v1/users/{userId} — "Change Role" action (Company Admin own-company users only, or
 * Super Admin any user; demo guide §2b). Roles are single-role-per-user (ADR-0002), so this
 * replaces the user's one role rather than adding to it.
 */
export function updateUserRole(userId: string, role: Role): Promise<UserProfile> {
  return apiFetch<UserProfile>(`/users/${userId}`, {
    method: "PATCH",
    body: { roles: [role] },
  });
}

/**
 * POST /api/v1/users/{userId}/reset-password — "Reset Password" action (Company Admin
 * own-company users only, or Super Admin any user; demo guide §2b). A brand-new temporary
 * password is set as the user's real credential and emailed to them directly — the response
 * never contains it, so there's nothing for the frontend to display beyond a confirmation.
 */
export function resetUserPassword(userId: string): Promise<void> {
  return apiFetch<void>(`/users/${userId}/reset-password`, { method: "POST" });
}
