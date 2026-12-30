import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, Eye, Link2, Plug, RotateCw } from "lucide-react";
import type { NetworkConnection } from "@/api/types";
import { useMyAccess } from "@/auth/useAccess";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Avatar, DataTable, type DataTableColumn } from "@/components/Content";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { useCopyInviteLink } from "@/features/team/useCopyInviteLink";
import { ConnectionProfileModal } from "@/features/network/ConnectionProfileModal";
import { NetworkStatusPill } from "@/features/network/NetworkStatusPill";
import { InviteLinkModal } from "@/features/team/InviteLink";
import {
  useAcceptConnection,
  useConnectInsurer,
  useDeclineConnection,
  useNetwork,
  useRemoveConnection,
  useResendNetworkInvite,
} from "@/features/network/useNetwork";

export const MY_NETWORK_PATH = "/settings/my-network";

/**
 * `/settings/my-network` (2026-11-18, project owner), laid out like Team and Permissions. Account
 * owners only.
 *
 * - **A brokerage** connects the insurers it already deals with ("Connect Insurer", by email). An
 *   insurer on Cover Compass gets a request to accept; one that isn't gets a sign-up invitation and
 *   is connected when it joins. Connected insurers receive the brokerage's requests for quote.
 * - **An underwriter organisation** sees brokers' requests to connect (Accept or Decline) and the
 *   brokerages it's connected to.
 */
export default function MyNetworkPage() {
  const query = useNetwork();
  const side = useMyAccess().data?.firm_type === "underwriter" ? "underwriter" : "broker";
  const [connecting, setConnecting] = useState(false);
  const connections = query.data?.connections ?? [];
  const requests = connections.filter((c) => c.status === "pending");

  return (
    <AppShell title="My Network">
      <div className="flex flex-col gap-6">
        <Link
          to="/settings"
          className="inline-flex items-center gap-1 self-start text-subheadline text-accent-text hover:underline"
        >
          <ChevronLeft className="size-4" aria-hidden /> Settings
        </Link>
        <PageTitle
          title="My Network"
          description={
            side === "broker"
              ? "Connect with insurers you already work with so they can receive your requests for submissions directly."
              : "Brokers who work with you connect here, so their requests for quote come straight to your desk."
          }
          actions={
            side === "broker" && (
              <Button leadingIcon={<Plug aria-hidden />} onClick={() => setConnecting(true)}>
                Connect Insurer
              </Button>
            )
          }
        />
        {query.isLoading && <Spinner label="Loading your network…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load your network.")}
          </Alert>
        )}

        {query.data && side === "underwriter" && requests.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-headline text-label">
              Connection requests <span className="text-label-secondary">({requests.length})</span>
            </h2>
            <NetworkTable rows={requests} side={side} />
          </section>
        )}

        {query.data && (
          <section className="flex flex-col gap-3">
            {side === "underwriter" && requests.length > 0 && (
              <h2 className="text-headline text-label">Your brokerages</h2>
            )}
            <NetworkTable
              rows={
                side === "underwriter"
                  ? connections.filter((c) => c.status !== "pending")
                  : connections
              }
              side={side}
              empty={
                side === "broker" ? (
                  <div className="flex flex-col items-center gap-3 py-4 text-center">
                    <p className="text-sm text-slate-500">
                      You haven't connected any insurers yet.
                    </p>
                    <Button
                      variant="tinted"
                      leadingIcon={<Plug aria-hidden />}
                      onClick={() => setConnecting(true)}
                    >
                      Connect Insurer
                    </Button>
                  </div>
                ) : (
                  <p className="text-center text-sm text-slate-500">
                    No brokerages are connected with you yet. When a broker asks to connect, the
                    request shows here and in your alerts.
                  </p>
                )
              }
            />
          </section>
        )}

        {query.data && side === "broker" && (
          <Alert tone="info">
            <strong className="font-semibold">Not connecting?</strong> You can still email your
            documents to any insurer yourself. They can then create the submission on their side of
            Cover Compass, or work it outside the platform.
          </Alert>
        )}
      </div>
      {side === "broker" && <ConnectModal open={connecting} onClose={() => setConnecting(false)} />}
    </AppShell>
  );
}

function NetworkTable({
  rows,
  side,
  empty,
}: {
  rows: NetworkConnection[];
  side: "broker" | "underwriter";
  empty?: React.ReactNode;
}) {
  const [viewing, setViewing] = useState<NetworkConnection | null>(null);
  const columns: DataTableColumn<NetworkConnection>[] = [
    {
      key: "name",
      header: side === "broker" ? "Insurer" : "Brokerage",
      cell: (c) => (
        <div className="flex items-center gap-3">
          {c.logo ? (
            <img
              src={c.logo}
              alt=""
              className="size-8 shrink-0 rounded-full border border-slate-200 object-contain"
            />
          ) : (
            <Avatar name={c.organisation_name} />
          )}
          <div className="min-w-0">
            <div className="font-medium text-slate-900">{c.organisation_name}</div>
            {c.status === "invited" && (
              <div className="text-xs text-slate-500">Not on Cover Compass yet</div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "email",
      header: side === "broker" ? "Contact email" : "Asked by",
      hideBelow: "md",
      cell: (c) =>
        side === "broker" ? (
          <span className="break-all text-slate-700">{c.contact_email}</span>
        ) : (
          <span className="text-slate-700">{c.requested_by}</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (c) => <NetworkStatusPill status={c.status} />,
    },
    {
      key: "since",
      header: "Since",
      hideBelow: "lg",
      cell: (c) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatDate(c.responded_at ?? c.requested_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "end",
      cell: (c) => <Actions connection={c} side={side} onView={() => setViewing(c)} />,
    },
  ];
  return (
    <>
      <DataTable
        caption={side === "broker" ? "Your insurers" : "Your brokerages"}
        columns={columns}
        rows={rows}
        rowKey={(c) => c.id}
        empty={empty}
      />
      <ConnectionProfileModal connection={viewing} side={side} onClose={() => setViewing(null)} />
    </>
  );
}

function Actions({
  connection: c,
  side,
  onView,
}: {
  connection: NetworkConnection;
  side: "broker" | "underwriter";
  onView: () => void;
}) {
  const accept = useAcceptConnection();
  const decline = useDeclineConnection();
  const remove = useRemoveConnection();
  const resend = useResendNetworkInvite();
  const copy = useCopyInviteLink();
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const onError = (error: unknown) =>
    showToast(getErrorMessage(error, "Could not update the connection."));
  const inviteExpired = c.invite_expires_at
    ? new Date(c.invite_expires_at).getTime() < Date.now()
    : false;

  if (side === "underwriter" && c.status === "pending")
    return (
      <div className="flex flex-wrap justify-end gap-1">
        <Button size="sm" variant="plain" leadingIcon={<Eye aria-hidden />} onClick={onView}>
          View
        </Button>
        <Button
          size="sm"
          variant="confirm"
          leadingIcon={<Check aria-hidden />}
          loading={accept.isPending}
          onClick={() =>
            accept.mutate(c.id, {
              onSuccess: () => showToast(`Connected with ${c.organisation_name}`),
              onError,
            })
          }
        >
          Accept
        </Button>
        <Button
          size="sm"
          variant="destructive-plain"
          loading={decline.isPending}
          onClick={() =>
            decline.mutate(c.id, {
              onSuccess: () => showToast(`Request from ${c.organisation_name} declined`),
              onError,
            })
          }
        >
          Decline
        </Button>
      </div>
    );

  // A connected insurer is disconnected from its profile (View), so the list stays simple.
  const removeLabel = c.status === "declined" ? "Remove" : "Withdraw";
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Button size="sm" variant="plain" leadingIcon={<Eye aria-hidden />} onClick={onView}>
        View
      </Button>
      {side === "broker" && c.status === "invited" && c.invite_token && !inviteExpired && (
        <Button
          size="sm"
          variant="plain"
          leadingIcon={<Link2 aria-hidden />}
          onClick={() => void copy({ invite_token: c.invite_token as string })}
        >
          Copy invite link
        </Button>
      )}
      {side === "broker" && c.status === "invited" && inviteExpired && (
        <Button
          size="sm"
          variant="plain"
          leadingIcon={<RotateCw aria-hidden />}
          loading={resend.isPending}
          onClick={() =>
            resend.mutate(c.id, {
              onSuccess: () => showToast(`New invitation link made for ${c.contact_email}`),
              onError,
            })
          }
        >
          New link
        </Button>
      )}
      {c.status === "connected" ? null : confirming ? (
        <>
          <Button
            size="sm"
            variant="destructive"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(c.id, {
                onSuccess: () => showToast(`${c.organisation_name} removed from your network`),
                onError,
              })
            }
          >
            {removeLabel}?
          </Button>
          <Button size="sm" variant="plain" onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </>
      ) : (
        <Button size="sm" variant="destructive-plain" onClick={() => setConfirming(true)}>
          {removeLabel}
        </Button>
      )}
    </div>
  );
}

/** Connect Insurer: just the email. An insurer not on Cover Compass also gets a name until they join. */
function ConnectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const connect = useConnectInsurer();
  const showToast = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [invited, setInvited] = useState<NetworkConnection | null>(null);
  const close = () => {
    setEmail("");
    setName("");
    connect.reset();
    onClose();
  };
  const ready = email.trim().length > 0;
  const send = () =>
    connect.mutate(
      { email, insurer_name: name.trim() || null },
      {
        onSuccess: (c) => {
          if (c.status === "invited") {
            showToast(`Invitation to join Cover Compass made for ${c.contact_email}`);
            setInvited(c);
          } else showToast(`Connection request sent to ${c.organisation_name}`);
          close();
        },
      },
    );

  return (
    <>
      <Modal
        open={open}
        onClose={close}
        title="Connect Insurer"
        description="Enter the email of your contact at the insurer. If they're on Cover Compass, they'll get a request to connect in their alerts. If not, they'll be invited to sign up, and connected as soon as they do."
        footer={
          <ModalActions>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              loading={connect.isPending}
              disabled={!ready}
              onClick={send}
              leadingIcon={<Plug aria-hidden />}
            >
              Connect
            </Button>
          </ModalActions>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) send();
          }}
        >
          <TextField
            label="Insurer contact email"
            type="email"
            required
            autoFocus
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="underwriter@insurer.co.uk"
          />
          <TextField
            label="Insurer name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Northgate Underwriting"
            helperText="Shown in your network until they join Cover Compass and name their organisation."
          />
          {connect.isError && (
            <Alert tone="danger">
              {getErrorMessage(connect.error, "Could not connect this insurer.")}
            </Alert>
          )}
          <button type="submit" hidden />
        </form>
      </Modal>
      <InviteLinkModal
        invite={
          invited?.invite_token && invited.invite_expires_at
            ? ({
                email: invited.contact_email,
                invite_token: invited.invite_token,
                expires_at: invited.invite_expires_at,
              } as Parameters<typeof InviteLinkModal>[0]["invite"])
            : null
        }
        title="Insurer invited to join"
        onClose={() => setInvited(null)}
      />
    </>
  );
}
