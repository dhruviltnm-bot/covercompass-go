import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, FileText, Plus, Power, RotateCw, Trash2, UserPlus } from "lucide-react";
import type {
  AdminAccountDetail,
  AdminMember,
  OrganisationDetails,
  PlanTier,
  TeamInvite,
  TeamRole,
} from "@/api/types";
import { areasFor, fullAccessFor, type AccessArea, type AccessMap } from "@/lib/access";
import { COUNTRIES, companyDetailsErrors, normaliseCompanyDetails } from "@/lib/companyDetails";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Tabs, TabCount } from "@/components/Tabs";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { Switch } from "@/components/Choice";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import { PANEL, PILL } from "@/features/insurer-matching/insurerMatchingModel";
import { INVITE_STATUS_META, ROLE_META, roleOptionsFor } from "@/features/team/teamModel";
import { CopyInviteLinkButton, InviteLinkModal } from "@/features/team/InviteLink";
import { AccessGrid } from "@/features/team/AccessGrid";
import { OrganisationLogo } from "@/features/profile/ProfilePage";
import {
  useAccount,
  useAccountDocuments,
  useInviteToAccount,
  useResendAccountInvite,
  useSetAccountMemberStatus,
  useUpdateAccount,
  useWithdrawAccountInvite,
} from "@/features/admin/useBrokerAccounts";
import {
  ADMIN_ACCOUNTS_PATH,
  ADMIN_UNDERWRITER_ACCOUNTS_PATH,
  TIER_LABEL,
  TIER_OPTIONS,
  limitFromText,
  peopleAgainstLimit,
} from "@/features/admin/adminModel";

const TH = "px-4 py-3 text-left text-xs font-medium text-slate-500";
const TD = "px-4 py-3.5";

type Tab = "people" | "details" | "plan" | "documents";

const ACTIVE_PILL = "border-emerald-200 bg-emerald-50 text-emerald-800";
const OFF_PILL = "border-slate-200 bg-slate-50 text-slate-500";

/**
 * One organisation in full (2026-11-18), for the platform admin: the live Cover Compass's Client
 * Accounts "Details", "Invite", "Features" and "Documents" in one page. The admin sees everyone in
 * the organisation, invites people into it, withdraws invitations, switches people off, keeps its
 * details and logo, and sets its plan and which modules it has.
 */
export default function AccountDetailPage() {
  const { id = "" } = useParams();
  const query = useAccount(id);
  const account = query.data;
  const [tab, setTab] = useState<Tab>("people");
  const update = useUpdateAccount(id);
  const showToast = useToast();
  const [switchingOff, setSwitchingOff] = useState(false);
  const listPath = account?.type === "underwriter" ? ADMIN_UNDERWRITER_ACCOUNTS_PATH : ADMIN_ACCOUNTS_PATH;
  const name = account?.name || account?.owner_invite?.email || "New organisation";

  return (
    <AppShell title={account?.name || "Organisation"}>
      <div className="flex flex-col gap-6">
        <Link
          to={listPath}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {account?.type === "underwriter" ? "Underwriter Account Owners" : "Broker Account Owners"}
        </Link>
        {query.isLoading && <Spinner label="Loading the organisation…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load the organisation.")}</Alert>
        )}
        {account && (
          <>
            <PageTitle
              title={
                <span className="flex flex-wrap items-center gap-3">
                  {account.logo && (
                    <span className="flex h-10 w-20 items-center justify-center rounded border border-slate-200 bg-white p-1">
                      <img src={account.logo} alt="" className="max-h-full max-w-full object-contain" />
                    </span>
                  )}
                  {account.name || <span className="italic text-slate-500">Not named yet</span>}
                  <span className={cn(PILL, account.status === "active" ? ACTIVE_PILL : OFF_PILL)}>
                    {account.status === "active" ? "Active" : "Switched off"}
                  </span>
                </span>
              }
              description={`${account.type === "underwriter" ? "Underwriter organisation" : "Brokerage"} · ${TIER_LABEL[account.plan.tier]} · ${peopleAgainstLimit(account.members + account.pending_invites, account.plan.max_users)} · created ${formatDate(account.created_at)}`}
              actions={
                <Button
                  variant={account.status === "active" ? "destructive-plain" : "confirm"}
                  leadingIcon={<Power aria-hidden />}
                  loading={update.isPending && update.variables?.status !== undefined}
                  onClick={() =>
                    account.status === "active"
                      ? setSwitchingOff(true)
                      : update.mutate(
                          { status: "active" },
                          { onSuccess: () => showToast(`${name} switched back on`) },
                        )
                  }
                >
                  {account.status === "active" ? "Switch off" : "Switch on"}
                </Button>
              }
            />
            <Tabs<Tab>
              label="Organisation"
              value={tab}
              onValueChange={setTab}
              tabs={[
                {
                  value: "people",
                  label: (
                    <>
                      People <TabCount n={account.people.length} />
                    </>
                  ),
                  content: <PeopleTab account={account} />,
                },
                { value: "details", label: "Details", content: <DetailsTab key={account.id} account={account} /> },
                { value: "plan", label: "Plan and modules", content: <PlanTab key={account.id} account={account} /> },
                { value: "documents", label: "Documents", content: <DocumentsTab id={account.id} enabled={tab === "documents"} /> },
              ]}
            />
          </>
        )}
      </div>
      <Modal open={switchingOff} onClose={() => setSwitchingOff(false)} title={`Switch off ${name}?`}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            No one at this organisation will be able to sign in until you switch it back on. Their
            data is kept.
          </p>
          <ModalActions>
            <Button variant="secondary" onClick={() => setSwitchingOff(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={update.isPending}
              onClick={() =>
                update.mutate(
                  { status: "inactive" },
                  {
                    onSuccess: () => {
                      showToast(`${name} switched off`);
                      setSwitchingOff(false);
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
    </AppShell>
  );
}

// --- People ----------------------------------------------------------------------------------

function PeopleTab({ account }: { account: AdminAccountDetail }) {
  const setMemberStatus = useSetAccountMemberStatus(account.id);
  const resend = useResendAccountInvite(account.id);
  const withdraw = useWithdrawAccountInvite(account.id);
  const showToast = useToast();
  const [inviting, setInviting] = useState(false);
  const [newInvite, setNewInvite] = useState<TeamInvite | null>(null);
  const [switchingOff, setSwitchingOff] = useState<AdminMember | null>(null);
  const error = setMemberStatus.error ?? resend.error ?? withdraw.error;

  return (
    <div className="flex flex-col gap-6">
      {error && <Alert tone="danger">{getErrorMessage(error, "Could not update the organisation.")}</Alert>}
      <section className={cn(PANEL, "overflow-hidden")}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">People</h2>
            <p className="text-xs text-slate-500">
              {peopleAgainstLimit(account.members + account.pending_invites, account.plan.max_users)},
              counting waiting invitations
            </p>
          </div>
          <Button size="sm" leadingIcon={<UserPlus aria-hidden />} onClick={() => setInviting(true)}>
            Invite someone
          </Button>
        </header>
        {account.people.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500">
            No one has joined yet. The account owner joins when they accept their invitation.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className={TH}>Name</th>
                  <th className={TH}>Role</th>
                  <th className={TH}>Access</th>
                  <th className={TH}>Last signed in</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {account.people.map((p) => {
                  const active = p.status === "active";
                  const role = ROLE_META[p.role];
                  return (
                    <tr key={p.id} className={cn("align-middle", !active && "text-slate-400")}>
                      <td className={TD}>
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500">
                          {p.email}
                          {p.job_title ? ` · ${p.job_title}` : ""}
                        </div>
                      </td>
                      <td className={TD}>
                        <span className={cn(PILL, role.className)}>{role.label}</span>
                      </td>
                      <td className={cn(TD, "text-xs text-slate-700")}>{p.access_summary}</td>
                      <td className={cn(TD, "text-xs text-slate-700")}>
                        {p.last_login_at ? formatDate(p.last_login_at) : "Never"}
                        <span className="block text-slate-500">
                          {p.login_count} sign-in{p.login_count === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td className={TD}>
                        <span className={cn(PILL, active ? ACTIVE_PILL : OFF_PILL)}>
                          {active ? "Active" : "Switched off"}
                        </span>
                      </td>
                      <td className={TD}>
                        <Button
                          size="sm"
                          variant={active ? "destructive-plain" : "confirm"}
                          leadingIcon={<Power aria-hidden />}
                          loading={setMemberStatus.isPending && setMemberStatus.variables?.memberId === p.id}
                          onClick={() =>
                            active
                              ? setSwitchingOff(p)
                              : setMemberStatus.mutate(
                                  { memberId: p.id, status: "active" },
                                  { onSuccess: () => showToast(`${p.name} switched back on`) },
                                )
                          }
                        >
                          {active ? "Switch off" : "Switch on"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={cn(PANEL, "overflow-hidden")}>
        <header className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Invitations</h2>
          <p className="text-xs text-slate-500">Not yet accepted. Withdrawing one stops its link working.</p>
        </header>
        {account.invites.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500">No invitations waiting.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className={TH}>Email</th>
                  <th className={TH}>Role</th>
                  <th className={TH}>Invited</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {account.invites.map((invite) => {
                  const meta = INVITE_STATUS_META[invite.status];
                  return (
                    <tr key={invite.id} className="align-middle">
                      <td className={cn(TD, "font-medium text-slate-900")}>{invite.email}</td>
                      <td className={TD}>
                        <span className={cn(PILL, ROLE_META[invite.role].className)}>
                          {ROLE_META[invite.role].label}
                        </span>
                      </td>
                      <td className={cn(TD, "text-xs text-slate-700")}>
                        {formatDate(invite.created_at)} by {invite.invited_by}
                        <span className="block text-slate-500">
                          {invite.status === "expired" ? "Expired" : "Valid until"} {formatDate(invite.expires_at)}
                        </span>
                      </td>
                      <td className={TD}>
                        <span className={cn(PILL, meta.className)}>{meta.label}</span>
                      </td>
                      <td className={TD}>
                        <div className="flex flex-wrap gap-1.5">
                          {invite.status === "pending" && <CopyInviteLinkButton invite={invite} />}
                          <Button
                            size="sm"
                            variant="secondary"
                            leadingIcon={<RotateCw aria-hidden />}
                            loading={resend.isPending && resend.variables === invite.id}
                            onClick={() =>
                              resend.mutate(invite.id, {
                                onSuccess: (renewed) => setNewInvite(renewed),
                              })
                            }
                          >
                            New link
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive-plain"
                            leadingIcon={<Trash2 aria-hidden />}
                            loading={withdraw.isPending && withdraw.variables === invite.id}
                            onClick={() =>
                              withdraw.mutate(invite.id, {
                                onSuccess: () => showToast(`Invitation for ${invite.email} withdrawn`),
                              })
                            }
                          >
                            Withdraw
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InviteModal
        account={account}
        open={inviting}
        onClose={() => setInviting(false)}
        onInvited={(invite) => {
          setInviting(false);
          setNewInvite(invite);
        }}
      />
      <InviteLinkModal invite={newInvite} title="Invitation link" onClose={() => setNewInvite(null)} />
      <Modal open={switchingOff !== null} onClose={() => setSwitchingOff(null)} title={`Switch off ${switchingOff?.name}?`}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            They won't be able to sign in until they're switched back on. Their work stays with the
            organisation.
          </p>
          <ModalActions>
            <Button variant="secondary" onClick={() => setSwitchingOff(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={setMemberStatus.isPending}
              onClick={() =>
                switchingOff &&
                setMemberStatus.mutate(
                  { memberId: switchingOff.id, status: "inactive" },
                  {
                    onSuccess: () => {
                      showToast(`${switchingOff.name} switched off`);
                      setSwitchingOff(null);
                    },
                    onError: () => setSwitchingOff(null),
                  },
                )
              }
            >
              Switch off
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </div>
  );
}

function InviteModal({
  account,
  open,
  onClose,
  onInvited,
}: {
  account: AdminAccountDetail;
  open: boolean;
  onClose: () => void;
  onInvited: (invite: TeamInvite) => void;
}) {
  const invite = useInviteToAccount(account.id);
  const options = roleOptionsFor(account.type);
  const memberRole = options[1].value;
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>(memberRole);
  const [access, setAccess] = useState<AccessMap>(fullAccessFor(account.type));
  const close = () => {
    setEmail("");
    setRole(memberRole);
    setAccess(fullAccessFor(account.type));
    invite.reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={`Invite someone to ${account.name || "this organisation"}`}
      description="Just their email. They add their name and choose a password when they open the link."
      footer={
        <ModalActions>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            leadingIcon={<Plus aria-hidden />}
            loading={invite.isPending}
            disabled={!email.trim()}
            onClick={() =>
              invite.mutate(
                { email, role, access: role === "company_admin" ? undefined : access },
                {
                  onSuccess: (created) => {
                    setEmail("");
                    invite.reset();
                    onInvited(created);
                  },
                },
              )
            }
          >
            Create invitation
          </Button>
        </ModalActions>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="Email address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Select
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value as TeamRole)}
          options={options}
          helperText={ROLE_META[role].description}
        />
        {role !== "company_admin" && <AccessGrid value={access} onChange={setAccess} firmType={account.type} />}
        {invite.isError && <Alert tone="danger">{getErrorMessage(invite.error, "Could not create the invitation.")}</Alert>}
      </div>
    </Modal>
  );
}

// --- Details ---------------------------------------------------------------------------------

type DetailsForm = { name: string } & Record<keyof OrganisationDetails, string>;

const DETAIL_KEYS: (keyof OrganisationDetails)[] = [
  "registration_number",
  "vat_number",
  "address_line_1",
  "address_line_2",
  "town",
  "postcode",
  "country",
  "phone",
  "website",
  "logo",
];

function formFrom(account: AdminAccountDetail): DetailsForm {
  const d = account.details;
  const form = { name: account.name } as DetailsForm;
  for (const key of DETAIL_KEYS) form[key] = d?.[key] ?? "";
  return form;
}

/**
 * The organisation's details: the same fields and checks as its account owner's "My profile"
 * (`lib/companyDetails.ts`, Dev 2026-11-17), plus phone, website and logo.
 */
function DetailsTab({ account }: { account: AdminAccountDetail }) {
  const update = useUpdateAccount(account.id);
  const showToast = useToast();
  const [form, setForm] = useState<DetailsForm>(() => formFrom(account));
  const [tried, setTried] = useState(false);
  const set = (key: keyof DetailsForm, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const { name, ...details } = form;
  const errors = companyDetailsErrors(details);
  const err = (key: keyof OrganisationDetails) => (tried ? errors[key] : undefined);
  const field = (key: keyof OrganisationDetails, label: string, extra: Record<string, unknown> = {}) => (
    <TextField label={label} value={form[key]} onChange={(e) => set(key, e.target.value)} error={err(key)} {...extra} />
  );

  return (
    <section className={cn(PANEL, "flex flex-col gap-5 p-5")}>
      <TextField
        label="Company name"
        value={form.name}
        onChange={(e) => set("name", e.target.value)}
        helperText={account.name ? undefined : "The account owner names it when they accept. You can name it now instead."}
      />
      <div className="grid gap-4 md:grid-cols-2">
        {field("registration_number", "Company registration number", { className: "font-mono uppercase", placeholder: "e.g. 01234567" })}
        {field("vat_number", "VAT number", { className: "font-mono uppercase", placeholder: "e.g. GB123456789" })}
      </div>
      <div className="grid gap-4 md:grid-cols-6">
        {field("address_line_1", "Address line 1", { containerClassName: "md:col-span-6" })}
        {field("address_line_2", "Address line 2 (optional)", { containerClassName: "md:col-span-6" })}
        {field("town", "Town or city", { containerClassName: "md:col-span-4" })}
        {field("postcode", "Postcode", { className: "uppercase", containerClassName: "md:col-span-2" })}
        <Select
          label="Country"
          placeholder="Choose a country"
          options={(form.country && !COUNTRIES.includes(form.country) ? [...COUNTRIES, form.country] : COUNTRIES).map((c) => ({ value: c, label: c }))}
          value={form.country}
          onChange={(e) => set("country", e.target.value)}
          containerClassName="md:col-span-6"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {field("phone", "Company phone", { type: "tel" })}
        {field("website", "Website")}
      </div>
      <OrganisationLogo
        logo={form.logo}
        canEdit
        onChange={(logo) => set("logo", logo)}
        hint="PNG, JPEG or WebP, up to 5 MB. Shown in the organisation's sidebar and on its reports. Save to keep it."
      />
      {update.isError && <Alert tone="danger">{getErrorMessage(update.error, "Could not save the details.")}</Alert>}
      <div className="flex justify-end">
        <Button
          loading={update.isPending}
          onClick={() => {
            setTried(true);
            if (Object.values(errors).some(Boolean)) return;
            update.mutate(
              { ...(name.trim() !== account.name ? { name } : {}), details: normaliseCompanyDetails(details) },
              { onSuccess: () => showToast("Organisation details saved") },
            );
          }}
        >
          Save details
        </Button>
      </div>
    </section>
  );
}

// --- Plan and modules ------------------------------------------------------------------------

function PlanTab({ account }: { account: AdminAccountDetail }) {
  const update = useUpdateAccount(account.id);
  const showToast = useToast();
  const [tier, setTier] = useState<PlanTier>(account.plan.tier);
  const [limit, setLimit] = useState(account.plan.max_users === null ? "" : String(account.plan.max_users));
  const [features, setFeatures] = useState(account.features);
  useEffect(() => setFeatures(account.features), [account.features]);
  const modules = areasFor(account.type).filter((a) => a.key !== "settings");
  const changed =
    tier !== account.plan.tier ||
    limitFromText(limit) !== account.plan.max_users ||
    modules.some((m) => features[m.key] !== account.features[m.key]);

  return (
    <div className="flex flex-col gap-6">
      <section className={cn(PANEL, "flex flex-col gap-4 p-5")}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Plan</h2>
          <p className="text-xs text-slate-500">
            The tier is a label for now: there's no billing in the demo. The user limit is enforced
            when anyone invites someone.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
          <Select label="Tier" value={tier} onChange={(e) => setTier(e.target.value as PlanTier)} options={TIER_OPTIONS} />
          <TextField
            label="User limit"
            type="number"
            min={1}
            max={500}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            helperText={`${account.members} ${account.members === 1 ? "person" : "people"} and ${account.pending_invites} waiting invitation${account.pending_invites === 1 ? "" : "s"} now. Blank for no limit.`}
          />
        </div>
      </section>
      <section className={cn(PANEL, "flex flex-col gap-4 p-5")}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Modules</h2>
          <p className="text-xs text-slate-500">
            A module that's off disappears for everyone at this organisation, its account owner
            included, and its pages and changes are refused. Their data is kept. Settings is always on.
          </p>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {modules.map((m) => (
            <li key={m.key} className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="text-sm font-medium text-slate-900">{m.label}</div>
                <div className="text-xs text-slate-500">{m.description}</div>
              </div>
              <Switch
                label={<span className="sr-only">{m.label}</span>}
                checked={features[m.key]}
                onCheckedChange={(on) => setFeatures((f) => ({ ...f, [m.key as AccessArea]: on }))}
              />
            </li>
          ))}
        </ul>
      </section>
      {update.isError && <Alert tone="danger">{getErrorMessage(update.error, "Could not save the plan.")}</Alert>}
      <div className="flex items-center justify-end gap-3">
        {changed && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}
        <Button
          disabled={!changed}
          loading={update.isPending}
          onClick={() =>
            update.mutate(
              { plan: { tier, max_users: limitFromText(limit) }, features },
              { onSuccess: () => showToast("Plan and modules saved") },
            )
          }
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}

// --- Documents -------------------------------------------------------------------------------

function DocumentsTab({ id, enabled }: { id: string; enabled: boolean }) {
  const query = useAccountDocuments(id, enabled);
  if (query.isLoading) return <Spinner label="Loading documents…" />;
  if (query.isError) return <Alert tone="danger">{getErrorMessage(query.error, "Could not load the documents.")}</Alert>;
  const items = query.data?.items ?? [];
  return (
    <section className={cn(PANEL, "overflow-hidden")}>
      <header className="border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">Documents</h2>
        <p className="text-xs text-slate-500">
          Every file uploaded at this organisation. In the demo the files stay in the browser that
          uploaded them, so only their names are listed.
        </p>
      </header>
      {items.length === 0 ? (
        <p className="px-4 py-6 text-sm text-slate-500">No documents yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className={TH}>Document</th>
                <th className={TH}>Kind</th>
                <th className={TH}>Client</th>
                <th className={TH}>Used in</th>
                <th className={TH}>Uploaded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((d) => (
                <tr key={d.id}>
                  <td className={TD}>
                    <span className="flex items-center gap-2 font-medium text-slate-900">
                      <FileText className="size-4 shrink-0 text-slate-400" aria-hidden />
                      {d.name}
                    </span>
                  </td>
                  <td className={cn(TD, "text-xs text-slate-700")}>{d.kind}</td>
                  <td className={cn(TD, "text-xs text-slate-700")}>{d.client_name ?? "–"}</td>
                  <td className={cn(TD, "text-xs text-slate-700")}>{d.used_in}</td>
                  <td className={cn(TD, "text-xs text-slate-700")}>
                    {formatDate(d.uploaded_at)}
                    {d.uploaded_by && <span className="block text-slate-500">{d.uploaded_by}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
