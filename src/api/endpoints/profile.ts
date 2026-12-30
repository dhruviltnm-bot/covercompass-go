import { apiFetch } from "@/api/client";
import type { BrokerProfile, BrokerProfileUpdateRequest } from "@/api/types";

/** My profile (2026-11-17). Served by the demo's mock API only (`src/mock/`). */
export function getMyProfile(): Promise<BrokerProfile> {
  return apiFetch<BrokerProfile>("/me/profile");
}

export function updateMyProfile(payload: BrokerProfileUpdateRequest): Promise<BrokerProfile> {
  return apiFetch<BrokerProfile>("/me/profile", { method: "PATCH", body: payload });
}
