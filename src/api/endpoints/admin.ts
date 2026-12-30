import { apiFetch } from "@/api/client";
import { normalizeEmail } from "@/lib/utils";
import type {
  AdminAccountDetail,
  AdminAccountUpdateRequest,
  AdminAnalytics,
  AdminDocumentList,
  AdminInviteRequest,
  AdminReportRow,
  AdminReportType,
  BrokerAccount,
  BrokerAccountCreateRequest,
  BrokerAccountListResponse,
  BrokerAccountStatus,
  PlatformSettings,
  TeamInvite,
  TeamMemberStatus,
} from "@/api/types";
import type { FirmType } from "@/lib/access";

/**
 * Platform admin: broker accounts (2026-11-17), underwriter accounts (2026-11-18), and since
 * 2026-11-18 each organisation's details, the platform's figures, reports and settings (from the
 * live Cover Compass's CC Staff Dashboard). Served by the demo's mock API only (`src/mock/`).
 */
export function listBrokerAccounts(type: FirmType = "broker"): Promise<BrokerAccountListResponse> {
  return apiFetch<BrokerAccountListResponse>(`/admin/accounts?type=${type}`);
}

export function createBrokerAccount(payload: BrokerAccountCreateRequest): Promise<BrokerAccount> {
  return apiFetch<BrokerAccount>("/admin/accounts", { method: "POST", body: { ...payload, owner_email: normalizeEmail(payload.owner_email) } });
}

export function setBrokerAccountStatus(id: string, status: BrokerAccountStatus): Promise<BrokerAccount> {
  return apiFetch<BrokerAccount>(`/admin/accounts/${id}`, { method: "PATCH", body: { status } });
}

export function resendOwnerInvite(id: string): Promise<BrokerAccount> {
  return apiFetch<BrokerAccount>(`/admin/accounts/${id}/resend-invite`, { method: "POST" });
}

export function getAccount(id: string): Promise<AdminAccountDetail> {
  return apiFetch<AdminAccountDetail>(`/admin/accounts/${id}`);
}

export function updateAccount(id: string, payload: AdminAccountUpdateRequest): Promise<AdminAccountDetail> {
  return apiFetch<AdminAccountDetail>(`/admin/accounts/${id}`, { method: "PATCH", body: payload });
}

export function inviteToAccount(id: string, payload: AdminInviteRequest): Promise<TeamInvite> {
  return apiFetch<TeamInvite>(`/admin/accounts/${id}/invites`, { method: "POST", body: { ...payload, email: normalizeEmail(payload.email) } });
}

export function resendAccountInvite(id: string, inviteId: string): Promise<TeamInvite> {
  return apiFetch<TeamInvite>(`/admin/accounts/${id}/invites/${inviteId}/resend`, { method: "POST" });
}

export function withdrawAccountInvite(id: string, inviteId: string): Promise<AdminAccountDetail> {
  return apiFetch<AdminAccountDetail>(`/admin/accounts/${id}/invites/${inviteId}`, { method: "DELETE" });
}

export function setAccountMemberStatus(id: string, memberId: string, status: TeamMemberStatus): Promise<AdminAccountDetail> {
  return apiFetch<AdminAccountDetail>(`/admin/accounts/${id}/members/${memberId}`, { method: "PATCH", body: { status } });
}

export function listAccountDocuments(id: string): Promise<AdminDocumentList> {
  return apiFetch<AdminDocumentList>(`/admin/accounts/${id}/documents`);
}

export function getPlatformAnalytics(): Promise<AdminAnalytics> {
  return apiFetch<AdminAnalytics>("/admin/analytics");
}

export function listPlatformReports(type?: AdminReportType): Promise<{ items: AdminReportRow[]; total: number }> {
  return apiFetch(`/admin/reports${type ? `?type=${type}` : ""}`);
}

export function getPlatformSettings(): Promise<PlatformSettings> {
  return apiFetch<PlatformSettings>("/admin/settings");
}

export function savePlatformSettings(payload: Partial<PlatformSettings>): Promise<PlatformSettings> {
  return apiFetch<PlatformSettings>("/admin/settings", { method: "PUT", body: payload });
}
