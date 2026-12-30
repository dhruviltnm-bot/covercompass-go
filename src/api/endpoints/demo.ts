import { apiFetch } from "@/api/client";

/** Puts the demo's starting examples back (mock API only). */
export function resetDemo(): Promise<void> {
  return apiFetch<void>("/demo/reset", { method: "POST" });
}
