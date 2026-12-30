import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBrokerAccount,
  getAccount,
  getPlatformAnalytics,
  getPlatformSettings,
  inviteToAccount,
  listAccountDocuments,
  listBrokerAccounts,
  listPlatformReports,
  resendAccountInvite,
  resendOwnerInvite,
  savePlatformSettings,
  setAccountMemberStatus,
  setBrokerAccountStatus,
  updateAccount,
  withdrawAccountInvite,
} from "@/api/endpoints/admin";
import type {
  AdminAccountUpdateRequest,
  AdminInviteRequest,
  BrokerAccountCreateRequest,
  BrokerAccountStatus,
  PlatformSettings,
  TeamMemberStatus,
} from "@/api/types";
import type { FirmType } from "@/lib/access";

/** Every admin query sits under this key, so any admin change refreshes them all. */
const ADMIN = ["admin"] as const;
const KEY = [...ADMIN, "accounts"] as const;

/** Broker accounts or (2026-11-18) underwriter accounts. */
export function useBrokerAccounts(type: FirmType = "broker", enabled = true) {
  return useQuery({ queryKey: [...KEY, type], queryFn: () => listBrokerAccounts(type), enabled });
}

/** One organisation in full (2026-11-18). */
export function useAccount(id: string) {
  return useQuery({ queryKey: [...KEY, "detail", id], queryFn: () => getAccount(id) });
}

export function useAccountDocuments(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "documents", id], queryFn: () => listAccountDocuments(id), enabled });
}

export function usePlatformAnalytics() {
  return useQuery({ queryKey: [...ADMIN, "analytics"], queryFn: getPlatformAnalytics });
}

export function usePlatformReports() {
  return useQuery({ queryKey: [...ADMIN, "reports"], queryFn: () => listPlatformReports() });
}

export function usePlatformSettings() {
  return useQuery({ queryKey: [...ADMIN, "settings"], queryFn: getPlatformSettings });
}

function useAdminMutation<V, R>(fn: (variables: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN }),
  });
}

export const useCreateBrokerAccount = () =>
  useAdminMutation((payload: BrokerAccountCreateRequest) => createBrokerAccount(payload));
export const useSetBrokerAccountStatus = () =>
  useAdminMutation(({ id, status }: { id: string; status: BrokerAccountStatus }) =>
    setBrokerAccountStatus(id, status),
  );
export const useResendOwnerInvite = () => useAdminMutation((id: string) => resendOwnerInvite(id));

export const useUpdateAccount = (id: string) =>
  useAdminMutation((payload: AdminAccountUpdateRequest) => updateAccount(id, payload));
export const useInviteToAccount = (id: string) =>
  useAdminMutation((payload: AdminInviteRequest) => inviteToAccount(id, payload));
export const useResendAccountInvite = (id: string) =>
  useAdminMutation((inviteId: string) => resendAccountInvite(id, inviteId));
export const useWithdrawAccountInvite = (id: string) =>
  useAdminMutation((inviteId: string) => withdrawAccountInvite(id, inviteId));
export const useSetAccountMemberStatus = (id: string) =>
  useAdminMutation(({ memberId, status }: { memberId: string; status: TeamMemberStatus }) =>
    setAccountMemberStatus(id, memberId, status),
  );
export const useSavePlatformSettings = () =>
  useAdminMutation((payload: Partial<PlatformSettings>) => savePlatformSettings(payload));
