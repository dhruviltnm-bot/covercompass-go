import { useQuery } from "@tanstack/react-query";
import { getMyAccess } from "@/api/endpoints/access";
import { useAuth } from "@/auth/useAuth";
import { canEdit, canView, type AccessArea } from "@/lib/access";

export const MY_ACCESS_KEY = ["me", "access"] as const;

/**
 * What the signed-in person can use (2026-11-17). Fetched rather than kept from sign-in, so a change
 * the account owner makes reaches the broker without signing in again (on the next refetch: every
 * 30 seconds, or when the tab regains focus).
 */
export function useMyAccess() {
  const { status } = useAuth();
  return useQuery({
    queryKey: MY_ACCESS_KEY,
    queryFn: getMyAccess,
    enabled: status === "signed_in",
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}

/** Can the signed-in person see / change this area? False while their access is still loading. */
export function useAreaAccess(area: AccessArea) {
  const access = useMyAccess().data?.access;
  return { canView: canView(access, area), canEdit: canEdit(access, area) };
}

/** True for a Broker Account Owner (full access, manages the team). */
export function useIsAccountOwner(): boolean {
  return useMyAccess().data?.kind === "account_owner";
}
