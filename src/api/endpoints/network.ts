import { apiFetch } from "@/api/client";
import { normalizeEmail } from "@/lib/utils";
import type {
  NetworkConnectRequest,
  NetworkConnection,
  NetworkOverview,
  NetworkRecipients,
} from "@/api/types";

/** My Network (2026-11-18): a brokerage's panel of insurers. Served by the demo's mock API only. */
export function getNetwork(): Promise<NetworkOverview> {
  return apiFetch<NetworkOverview>("/network");
}

/** Who a new submission would go to. Anyone in a brokerage can ask. */
export function getNetworkRecipients(): Promise<NetworkRecipients> {
  return apiFetch<NetworkRecipients>("/network/recipients");
}

export function connectInsurer(payload: NetworkConnectRequest): Promise<NetworkConnection> {
  return apiFetch<NetworkConnection>("/network", {
    method: "POST",
    body: { ...payload, email: normalizeEmail(payload.email) },
  });
}

export function resendNetworkInvite(id: string): Promise<NetworkConnection> {
  return apiFetch<NetworkConnection>(`/network/${id}/resend`, { method: "POST" });
}

export function acceptConnection(id: string): Promise<NetworkConnection> {
  return apiFetch<NetworkConnection>(`/network/${id}/accept`, { method: "POST" });
}

export function declineConnection(id: string): Promise<NetworkConnection> {
  return apiFetch<NetworkConnection>(`/network/${id}/decline`, { method: "POST" });
}

export function removeConnection(id: string): Promise<void> {
  return apiFetch<void>(`/network/${id}`, { method: "DELETE" });
}
