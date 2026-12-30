import { Copy, Link2 } from "lucide-react";
import type { TeamInvite } from "@/api/types";
import { Button } from "@/components/Button";
import { Modal, ModalActions } from "@/components/Modal";
import { formatDate } from "@/lib/utils";
import { inviteLink } from "@/features/team/teamModel";
import { useCopyInviteLink } from "@/features/team/useCopyInviteLink";

/** A small "Copy link" button for tables. */
export function CopyInviteLinkButton({ invite }: { invite: TeamInvite }) {
  const copy = useCopyInviteLink();
  return (
    <Button
      size="sm"
      variant="tinted"
      leadingIcon={<Link2 aria-hidden />}
      onClick={() => void copy(invite)}
    >
      Copy invite link
    </Button>
  );
}

/**
 * Shown straight after inviting someone (2026-11-17): the demo sends no email, so this is the link
 * to pass on. Opening it lets them choose a password and sign in.
 */
export function InviteLinkModal({
  invite,
  title,
  onClose,
}: {
  invite: TeamInvite | null;
  title: string;
  onClose: () => void;
}) {
  const copy = useCopyInviteLink();
  return (
    <Modal
      open={invite !== null}
      onClose={onClose}
      title={title}
      description="The demo doesn't send emails. Copy this link and send it to them: they add their name, choose a password and are signed in."
    >
      {invite && (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">For</dt>
            <dd className="text-slate-900">{invite.email}</dd>
            <dt className="text-slate-500">Valid until</dt>
            <dd className="text-slate-900">{formatDate(invite.expires_at)}</dd>
          </dl>
          <p className="break-all rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-700">
            {inviteLink(invite.invite_token)}
          </p>
          <ModalActions>
            <Button
              variant="secondary"
              leadingIcon={<Copy aria-hidden />}
              onClick={() => void copy(invite)}
            >
              Copy invite link
            </Button>
            <Button onClick={onClose}>Done</Button>
          </ModalActions>
        </div>
      )}
    </Modal>
  );
}
