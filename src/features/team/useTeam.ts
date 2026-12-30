import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getTeam,
  inviteTeamMember,
  resendInvite,
  revokeInvite,
  updateTeamMember,
} from "@/api/endpoints/team";
import type { TeamInviteRequest, TeamMemberUpdateRequest, TeamOverview } from "@/api/types";

const KEY = ["team"] as const;

export function useTeam() {
  return useQuery({ queryKey: KEY, queryFn: getTeam });
}

/** Every team call returns the whole overview, so the cache is replaced rather than refetched. */
function useTeamMutation<V>(fn: (variables: V) => Promise<TeamOverview>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (overview) => queryClient.setQueryData(KEY, overview),
  });
}

export const useInviteTeamMember = () =>
  useTeamMutation((payload: TeamInviteRequest) => inviteTeamMember(payload));
export const useResendInvite = () => useTeamMutation((id: string) => resendInvite(id));
export const useRevokeInvite = () => useTeamMutation((id: string) => revokeInvite(id));
export const useUpdateTeamMember = () =>
  useTeamMutation(({ id, payload }: { id: string; payload: TeamMemberUpdateRequest }) =>
    updateTeamMember(id, payload),
  );
