import { useState, type FormEvent } from "react";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { useChangeMyPassword } from "@/features/profile/useProfile";

const MIN_LENGTH = 10;

/**
 * Change password (2026-11-17), from the profile menu. In the demo the new password is kept in
 * this browser only (`mock/accounts.ts`), so the shared password still works anywhere else.
 */
export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const change = useChangeMyPassword();
  const showToast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [tried, setTried] = useState(false);

  const errors = {
    current: !current ? "Enter your current password." : undefined,
    next: next.length < MIN_LENGTH ? `Use at least ${MIN_LENGTH} characters.` : next === current ? "Choose a password you aren't using now." : undefined,
    confirm: confirm !== next ? "The passwords don't match." : undefined,
  };

  const close = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setTried(false);
    change.reset();
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (errors.current || errors.next || errors.confirm) return;
    change.mutate(
      { current_password: current, new_password: next },
      {
        onSuccess: () => {
          showToast("Password changed");
          close();
        },
      },
    );
  };

  return (
    <Modal open={open} onClose={close} title="Change password" description="Use the new password next time you sign in.">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={tried ? errors.current : undefined}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          helperText={`At least ${MIN_LENGTH} characters.`}
          error={tried ? errors.next : undefined}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={tried ? errors.confirm : undefined}
        />
        <Alert tone="info">This is a demo: the new password works in this browser only. Elsewhere, the shared demo password still signs you in.</Alert>
        {change.isError && <Alert tone="danger">{getErrorMessage(change.error, "Could not change your password.")}</Alert>}
        <ModalActions>
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={change.isPending}>
            Change password
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
