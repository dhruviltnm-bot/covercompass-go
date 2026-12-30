import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptConnection,
  connectInsurer,
  declineConnection,
  getNetwork,
  getNetworkRecipients,
  removeConnection,
  resendNetworkInvite,
} from "@/api/endpoints/network";
import type { NetworkConnectRequest } from "@/api/types";

const KEY = ["network"] as const;

export function useNetwork() {
  return useQuery({ queryKey: KEY, queryFn: getNetwork });
}

/** Who a new submission would go to (for the broker's "Send to" choice). */
export function useNetworkRecipients(enabled = true) {
  return useQuery({ queryKey: [...KEY, "recipients"], queryFn: getNetworkRecipients, enabled });
}

/** Every change refetches the network, since each one can change both lists. */
function useNetworkMutation<V, R>(fn: (variables: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export const useConnectInsurer = () =>
  useNetworkMutation((payload: NetworkConnectRequest) => connectInsurer(payload));
export const useResendNetworkInvite = () =>
  useNetworkMutation((id: string) => resendNetworkInvite(id));
export const useAcceptConnection = () => useNetworkMutation((id: string) => acceptConnection(id));
export const useDeclineConnection = () => useNetworkMutation((id: string) => declineConnection(id));
export const useRemoveConnection = () => useNetworkMutation((id: string) => removeConnection(id));
