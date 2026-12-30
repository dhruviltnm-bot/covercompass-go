import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { UserProfile } from "@/api/types";
import type { BrokerOption } from "@/features/fleet-submission/steps/CompanyDetailsStep";

/**
 * The brokers the placement desk can create a submission for (2026-11-17): the demo's broker
 * accounts (`GET /users`). Each resolves to `broker_id`, so the broker sees the submission too.
 */
export function useDemoBrokers(enabled: boolean): BrokerOption[] {
  const query = useQuery({
    queryKey: ["users"],
    queryFn: () => apiFetch<{ items: UserProfile[] }>("/users"),
    enabled,
  });
  return (query.data?.items ?? []).map((u) => ({ id: u.id, name: u.full_name, companyName: null, kind: "user" as const }));
}
