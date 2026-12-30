import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyProfile, updateMyProfile } from "@/api/endpoints/profile";
import { changeMyPassword } from "@/api/endpoints/auth";
import { MY_ACCESS_KEY } from "@/auth/useAccess";
import type { BrokerProfileUpdateRequest, ChangePasswordRequest } from "@/api/types";

export const PROFILE_KEY = ["me", "profile"] as const;

export function useMyProfile(enabled = true) {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: getMyProfile, enabled });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BrokerProfileUpdateRequest) => updateMyProfile(payload),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      // The organisation's name and logo show in the sidebar.
      void queryClient.invalidateQueries({ queryKey: MY_ACCESS_KEY });
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({ mutationFn: (payload: ChangePasswordRequest) => changeMyPassword(payload) });
}
