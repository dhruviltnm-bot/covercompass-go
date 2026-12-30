import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Power, RotateCw, Search } from "lucide-react";
import type { BrokerAccount } from "@/api/types";
import type { FirmType } from "@/lib/access";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { FIELD_HEIGHT, controlClasses } from "@/components/fieldStyles";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import { PANEL, PILL } from "@/features/insurer-matching/insurerMatchingModel";
import { INVITE_STATUS_META } from "@/features/team/teamModel";
import { CopyInviteLinkButton, InviteLinkModal } from "@/features/team/InviteLink";
import {
  useBrokerAccounts,
  useCreateBrokerAccount,
  usePlatformSettings,
  useResendOwnerInvite,
  useSetBrokerAccountStatus,
} from "@/features/admin/useBrokerAccounts";
import {
  TIER_LABEL,
  TIER_OPTIONS,
  accountPath,
  limitFromText,
  usersAgainstLimit,
} from "@/features/admin/adminModel";
import type { PlanTier } from "@/api/types";

const TH = "px-4 py-3 text-left text-xs font-medium text-slate-500";

/** The screen's wording for each kind of organisation. */
const COPY: Record<
  FirmType,
  { owners: string; owner: string; description: string; placeholder: string; error: string }
> = {
  broker: {
    owners: "Broker Account Owners",
    owner: "Broker Account Owner",
    description:
      "Each Broker Account Owner holds an organisation with its own clients, comparisons and team. They have full access and invite their own brokers.",
    placeholder: "owner@theirbrokerage.co.uk",
    error: "Could not update the broker account.",
  },
  underwriter: {
    owners: "Underwriter Account Owners",
    owner: "Underwriter Account Owner",
    description:
      "Each Underwriter Account Owner holds an organisation that works on the placement desk: every brokerage's submissions, scored against its own templates. They have full access and invite their own underwriters.",
    placeholder: "owner@theirfirm.co.uk",
    error: "Could not update the underwriter account.",
  },
};

/**
 * The platform admin's screens: `/admin/broker-accounts` (2026-11-17) and
 * `/admin/underwriter-accounts` (2026-11-18). Each broker account is a brokerage with its own clients,
 * comparisons and team, and its **Broker Account Owner**, who invites the brokerage's brokers. Each
 * underwriter account is an organisation on the placement desk, and its **Underwriter Account
 * Owner** invites its underwriters. Creating one makes the owner's invitation link; the demo sends
 * no email, so the admin copies the link and passes it on.
 */
export default function BrokerAccountsPage({ type = "broker" }: { type?: FirmType }) {
  const copy = COPY[type];
  const query = useBrokerAccounts(type);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<BrokerAccount | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const all = query.data?.items;
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (all ?? []).filter(
      (a) =>
        (status === "all" || a.status === status) &&
        (!needle ||
          [a.name, a.owner_invite?.email, ...a.owners.flatMap((o) => [o.name, o.email])]
            .filter(Boolean)
            .some((text) => text!.toLowerCase().includes(needle))),
    );
  }, [all, search, status]);

  return (
    <AppShell title={copy.owners}>
      <div className="flex flex-col gap-6">
        <PageTitle
          title={copy.owners}
          description={copy.description}
          actions={
            <Button leadingIcon={<Plus aria-hidden />} onClick={() => setCreating(true)}>
              New {copy.owner}
            </Button>
          }
        />
        {query.isLoading && <Spinner label={`Loading ${copy.owners}…`} />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, `Could not load the ${copy.owners}.`)}
          </Alert>
        )}
        {query.data && query.data.items.length > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="relative min-w-[16rem] flex-1 sm:max-w-sm">
              <span className="sr-only">Search organisations</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by organisation, owner or email"
                className={cn(controlClasses(false), FIELD_HEIGHT, "pl-9")}
              />
            </label>
            <Select
              label="Status"
              hideLabel
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              options={[
                { value: "all", label: "All statuses" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Switched off" },
              ]}
              containerClassName="w-44"
            />
          </div>
        )}
        {query.data &&
          (query.data.items.length === 0 ? (
            <section className={PANEL}>
              <EmptyState
                icon={Building2}
                title={`No ${copy.owners} yet`}
                description="Invite one for each organisation: the person who will own its account."
                action={<Button onClick={() => setCreating(true)}>New {copy.owner}</Button>}
              />
            </section>
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-500">No organisations match.</p>
          ) : (
            <AccountsTable items={items} type={type} />
          ))}
      </div>
      <NewAccountModal
        type={type}
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(account) => {
          setCreating(false);
          setCreated(account);
        }}
      />
      <InviteLinkModal
        invite={created?.owner_invite ?? null}
        title="Invitation created"
        onClose={() => setCreated(null)}
      />
    </AppShell>
  );
}

function AccountsTable({ items, type }: { items: BrokerAccount[]; type: FirmType }) {
  const underwriter = type === "underwriter";
  const setStatus = useSetBrokerAccountStatus();
  const resend = useResendOwnerInvite();
  const showToast = useToast();
  const [switchingOff, setSwitchingOff] = useState<BrokerAccount | null>(null);
  const error = setStatus.error ?? resend.error;

  return (
    <section className={cn(PANEL, "overflow-hidden")}>
      {error && (
        <div className="px-6 pt-4">
          <Alert tone="danger">
            {getErrorMessage(error, COPY[type].error)}
          </Alert>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              <th className={TH}>Organisation</th>
              <th className={TH}>Account owner</th>
              <th className={TH}>Plan</th>
              <th className={TH}>People</th>
              {underwriter ? (
                <th className={TH}>Risk scores</th>
              ) : (
                <>
                  <th className={TH}>Clients</th>
                  <th className={TH}>Comparisons</th>
                </>
              )}
              <th className={TH}>Status</th>
              <th className={TH}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((a) => {
              const invite = a.owner_invite;
              const inviteMeta = invite ? INVITE_STATUS_META[invite.status] : null;
              const active = a.status === "active";
              return (
                <tr key={a.id} className={cn("align-middle", !active && "text-slate-400")}>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      {a.logo && (
                        <span className="flex h-9 w-16 shrink-0 items-center justify-center rounded border border-slate-200 bg-white p-1">
                          <img src={a.logo} alt="" className="max-h-full max-w-full object-contain" />
                        </span>
                      )}
                      <div>
                        <Link
                          to={accountPath(a.id)}
                          className="font-medium text-slate-900 underline-offset-2 hover:text-sky-700 hover:underline"
                        >
                          {a.name || (
                            <span className="font-normal italic text-slate-500">
                              Named when the owner accepts
                            </span>
                          )}
                        </Link>
                        <div className="text-xs text-slate-500">
                          Created {formatDate(a.created_at)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {/* The first owner in full; any others by name, emails on hover (2026-11-23),
                        so an organisation with several owners stays one tidy row. */}
                    {a.owners.slice(0, 1).map((o) => (
                      <div key={o.id} className="text-xs">
                        <span className="font-medium text-slate-900">{o.name}</span>
                        <span className="block whitespace-nowrap text-slate-500">
                          {o.email} ·{" "}
                          {o.last_login_at
                            ? `last signed in ${formatDate(o.last_login_at)}`
                            : "never signed in"}
                        </span>
                      </div>
                    ))}
                    {a.owners.length > 1 && (
                      <div
                        className="mt-1 text-xs text-slate-600"
                        title={a.owners.slice(1).map((o) => `${o.name} (${o.email})`).join("\n")}
                      >
                        +{a.owners.length - 1} more: {a.owners.slice(1).map((o) => o.name).join(", ")}
                      </div>
                    )}
                    {invite && inviteMeta && (
                      <div className="mt-1 text-xs">
                        <span className="font-medium text-slate-900">{invite.email}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={cn(PILL, inviteMeta.className)}>
                            Invitation {inviteMeta.label.toLowerCase()}
                          </span>
                          {invite.status === "pending" && <CopyInviteLinkButton invite={invite} />}
                        </span>
                      </div>
                    )}
                    {!a.owners.length && !invite && (
                      <span className="text-xs text-slate-400">No owner</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-700">{TIER_LABEL[a.plan.tier]}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-700">
                    {usersAgainstLimit(a.members + a.pending_invites, a.plan.max_users)}
                    {a.pending_invites > 0 && (
                      <span className="block font-sans text-slate-500">
                        {a.pending_invites} invited
                      </span>
                    )}
                  </td>
                  {underwriter ? (
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      {a.risk_scores}
                    </td>
                  ) : (
                    <>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">{a.clients}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                        {a.comparisons}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        PILL,
                        active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-50 text-slate-500",
                      )}
                    >
                      {active ? "Active" : "Switched off"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {invite && (
                        <Button
                          size="sm"
                          variant="secondary"
                          leadingIcon={<RotateCw aria-hidden />}
                          loading={resend.isPending && resend.variables === a.id}
                          onClick={() =>
                            resend.mutate(a.id, {
                              onSuccess: (updated) =>
                                showToast(
                                  `New link made for ${invite.email}, valid until ${formatDate(updated.owner_invite?.expires_at ?? invite.expires_at)}`,
                                ),
                            })
                          }
                        >
                          New link
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={active ? "destructive-plain" : "confirm"}
                        leadingIcon={<Power aria-hidden />}
                        loading={setStatus.isPending && setStatus.variables?.id === a.id}
                        onClick={() =>
                          active
                            ? setSwitchingOff(a)
                            : setStatus.mutate(
                                { id: a.id, status: "active" },
                                {
                                  onSuccess: () =>
                                    showToast(
                                      `${a.name || a.owner_invite?.email || "Account"} switched back on`,
                                    ),
                                },
                              )
                        }
                      >
                        {active ? "Switch off" : "Switch on"}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal
        open={switchingOff !== null}
        onClose={() => setSwitchingOff(null)}
        title={`Switch off ${switchingOff?.name || switchingOff?.owner_invite?.email || "this account"}?`}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            No one at this organisation will be able to sign in until you switch it back on. Their
            data is kept.
          </p>
          <ModalActions>
            <Button variant="secondary" onClick={() => setSwitchingOff(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={setStatus.isPending}
              onClick={() =>
                switchingOff &&
                setStatus.mutate(
                  { id: switchingOff.id, status: "inactive" },
                  {
                    onSuccess: () => {
                      showToast(
                        `${switchingOff.name || switchingOff.owner_invite?.email || "Account"} switched off`,
                      );
                      setSwitchingOff(null);
                    },
                  },
                )
              }
            >
              Switch off
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </section>
  );
}

function NewAccountModal({
  type,
  open,
  onClose,
  onCreated,
}: {
  type: FirmType;
  open: boolean;
  onClose: () => void;
  onCreated: (account: BrokerAccount) => void;
}) {
  const copy = COPY[type];
  const create = useCreateBrokerAccount();
  const settings = usePlatformSettings();
  const defaults = settings.data?.default_plan;
  const blank = { owner_email: "", tier: null as PlanTier | null, max_users: null as string | null };
  const [form, setForm] = useState(blank);
  const tier = form.tier ?? defaults?.tier ?? "professional";
  const maxUsers = form.max_users ?? (defaults?.max_users == null ? "" : String(defaults.max_users));
  const close = () => {
    setForm(blank);
    create.reset();
    onClose();
  };
  const ready = form.owner_email.trim();

  return (
    <Modal
      open={open}
      onClose={close}
      title={`New ${copy.owner}`}
      description={`Just their email. They name their organisation and add their own details when they accept the invitation link, which is valid for ${settings.data?.invite_days ?? 7} days. Their organisation gets its own data.`}
      footer={
        <ModalActions>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            loading={create.isPending}
            disabled={!ready}
            onClick={() =>
              create.mutate({ owner_email: form.owner_email, type, plan: { tier, max_users: limitFromText(maxUsers) } }, {
                onSuccess: (account) => {
                  setForm(blank);
                  create.reset();
                  onCreated(account);
                },
              })
            }
          >
            Send invitation
          </Button>
        </ModalActions>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Email address"
          type="email"
          required
          value={form.owner_email}
          onChange={(e) => setForm({ ...form, owner_email: e.target.value })}
          placeholder={copy.placeholder}
          helperText="They sign in with this. It can't already be in use on Cover Compass Go."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Tier"
            value={tier}
            onChange={(e) => setForm({ ...form, tier: e.target.value as PlanTier })}
            options={TIER_OPTIONS}
          />
          <TextField
            label="User limit"
            type="number"
            min={1}
            max={500}
            value={maxUsers}
            onChange={(e) => setForm({ ...form, max_users: e.target.value })}
            helperText="Members plus waiting invitations. Blank for no limit."
          />
        </div>
        {create.isError && (
          <Alert tone="danger">
            {getErrorMessage(create.error, `Could not create the ${copy.owner}.`)}
          </Alert>
        )}
      </div>
    </Modal>
  );
}
