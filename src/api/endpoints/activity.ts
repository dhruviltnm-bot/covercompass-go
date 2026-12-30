import { apiFetch } from "@/api/client";
import type { ActivityListResponse, ActivityScope } from "@/api/types";

/** Activity (2026-11-18): who did what. Served by the demo's mock API only (`src/mock/activity.ts`). */
export function listActivity(params: {
  scope?: ActivityScope;
  organisation?: string;
  area?: string;
  limit?: number;
} = {}): Promise<ActivityListResponse> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") query.set(key, String(value));
  const qs = query.toString();
  return apiFetch<ActivityListResponse>(`/activity${qs ? `?${qs}` : ""}`);
}

/** Marks everything up to now as seen, for the bell's count. */
export function markActivityRead(): Promise<void> {
  return apiFetch<void>("/activity/read", { method: "POST" });
}
