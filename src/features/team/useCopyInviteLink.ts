import type { TeamInvite } from "@/api/types";
import { useToast } from "@/components/toastContext";
import { inviteLink } from "@/features/team/teamModel";

/** Copy someone's invite link, with a toast either way. */
export function useCopyInviteLink() {
  const showToast = useToast();
  return async (invite: Pick<TeamInvite, "invite_token">) => {
    try {
      await navigator.clipboard.writeText(inviteLink(invite.invite_token));
      showToast("Invite link copied");
    } catch {
      showToast("Could not copy: select the link instead");
    }
  };
}
