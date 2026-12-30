import { apiFetch } from "@/api/client";
import type {
  Client,
  ClientCreateRequest,
  ClientExtractResponse,
  ClientListResponse,
  ClientUpdateRequest,
} from "@/api/types";

/** Client management (2026-11-11). Served by the demo's mock API only (`src/mock/`). */
export function listClients(): Promise<ClientListResponse> {
  return apiFetch<ClientListResponse>("/clients");
}

export function createClient(payload: ClientCreateRequest): Promise<Client> {
  return apiFetch<Client>("/clients", { method: "POST", body: payload });
}

export function updateClient(clientId: string, payload: ClientUpdateRequest): Promise<Client> {
  return apiFetch<Client>(`/clients/${clientId}`, { method: "PATCH", body: payload });
}

export function deleteClient(clientId: string): Promise<void> {
  return apiFetch<void>(`/clients/${clientId}`, { method: "DELETE" });
}

/** "AI Client Upload": reads a client document and returns details to prefill Add Client. */
export function extractClient(filename: string): Promise<ClientExtractResponse> {
  return apiFetch<ClientExtractResponse>("/clients/extract", { method: "POST", body: { filename } });
}
