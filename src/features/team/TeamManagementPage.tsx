import { useState } from "react";
import {
  Clock,
  Link2,
  MinusCircle,
  RotateCw,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import type { TeamInvite, TeamMember, TeamRole } from "@/api/types";
import { useAuth } from "@/auth/useAuth";
import { useIsAccountOwner, useMyAccess } from "@/auth/useAccess";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Avatar, DataTable, Disclosure, type DataTableColumn } from "@/components/Content";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { PILL } from "@/features/insurer-matching/insurerMatchingModel";
import {
  useInviteTeamMember,
  useResendInvite,
  useRevokeInvite,
  useTeam,
  useUpdateTeamMember,
} from "@/features/team/useTeam";
import { ROLE_META, memberName, memberRoleFor, roleOptionsFor } from "@/features/team/teamModel";
import { AccessGrid } from "@/features/team/AccessGrid";
import { InviteLinkModal } from "@/features/team/InviteLink";
import { useCopyInviteLink } from "@/features/team/useCopyInviteLink";
import {
  ACCESS_LEVEL_META,
  accessSummary,
  areasFor,
  fullAccessFor,
  type AccessMap,
} from "@/lib/access";
import { formatDate } from "@/lib/utils";

/**
 * The signed-in person's kind of organisation (2026-11-18): a brokerage, whose people are Standard
 * users, or an underwriter organisation, whose people are underwriters with the desk's areas.
 */
function useFirm() {
  const firmType = useMyAccess().data?.firm_type ?? "broker";
  return {
    firmType,
    memberRole: memberRoleFor(firmType),
    roleOptions: roleOptionsFor(firmType),
    noun: firmType === "underwriter" ? "organisation" : "brokerage",
  };
}

/** One row of the list: someone in the team, or someone invited who hasn't joined yet. */
type Row = { kind: "member"; member: TeamMember } | { kind: "invite"; invite: TeamInvite };

/**
 * `/team-management` (2026-11-18, project owner: "too complex… simplify the onboarding and team
 * management"). It replaces Manage Brokers and Teams & Permissions. There are no teams any more: one
 * list of everyone in the brokerage, with their user type and what they can use. The account owner
 * invites people by email and edits their user type and permissions. Everyone else sees the same
 * list read-only, without the invitations. The person invited fills in their own details.
 */
export default function TeamManagementPage() {
  const query = useTeam();
  const isOwner = useIsAccountOwner();
  const { noun } = useFirm();
  const [inviting, setInviting] = useState(false);

  const rows: Row[] = query.data
    ? [
        ...query.data.members.map((member): Row => ({ kind: "member", member })),
        ...query.data.invites.map((invite): Row => ({ kind: "invite", invite })),
      ]
    : [];

  return (
    <AppShell title="Team and Permissions">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Team and Permissions"
          description={
            isOwner
              ? `Everyone in your ${noun} and what each person can use. Invite someone by email: they fill in their own details when they join.`
              : `Everyone in your ${noun} and what each person can use.`
          }
          actions={
            isOwner && (
              <Button leadingIcon={<UserPlus aria-hidden />} onClick={() => setInviting(true)}>
                Invite team member
              </Button>
            )
          }
        />
        {!isOwner && query.data && (
          <Alert tone="info">
            Only your account owner can invite people or change permissions.
          </Alert>
        )}
        {query.isLoading && <Spinner label="Loading your team…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load your team.")}</Alert>
        )}
        {query.data && <TeamTable rows={rows} isOwner={isOwner} />}
      </div>
      {isOwner && (
        <InviteModal
          open={inviting}
          onClose={() => setInviting(false)}
          organisation={query.data?.organisation_name ?? ""}
        />
      )}
    </AppShell>
  );
}

function TeamTable({ rows, isOwner }: { rows: Row[]; isOwner: boolean }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState<TeamMember | null>(null);

  const columns: DataTableColumn<Row>[] = [
    {
      key: "name",
      header: "Name",
      cell: (row) =>
        row.kind === "member" ? (
          <div className="flex items-center gap-3">
            <Avatar name={memberName(row.member) || row.member.email} />
            <div className="min-w-0">
              <div className="font-medium text-slate-900">
                {memberName(row.member) || "Name not added yet"}
                {row.member.id === user?.id && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>
                )}
              </div>
              {row.member.job_title && (
                <div className="text-xs text-slate-500">{row.member.job_title}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400">
              <Clock className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="font-medium text-slate-500">Invited</div>
              <div className="text-xs text-slate-500">Not joined yet</div>
            </div>
          </div>
        ),
    },
    {
      key: "email",
      header: "Email",
      hideBelow: "md",
      cell: (row) => (
        <span className="block max-w-[16rem] truncate text-slate-700" title={row.kind === "member" ? row.member.email : row.invite.email}>
          {row.kind === "member" ? row.member.email : row.invite.email}
        </span>
      ),
    },
    {
      key: "type",
      header: "User type",
      cell: (row) => <UserType role={row.kind === "member" ? row.member.role : row.invite.role} />,
    },
    {
      key: "permissions",
      header: "Permissions",
      className: "min-w-[200px]",
      cell: (row) =>
        row.kind === "member" ? (
          <Permissions role={row.member.role} access={row.member.access} />
        ) : (
          <Permissions role={row.invite.role} access={row.invite.access} />
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <Status row={row} />,
    },
  ];
  if (isOwner)
    columns.push({
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "end",
      cell: (row) =>
        row.kind === "member" ? (
          <MemberActions member={row.member} onEdit={() => setEditing(row.member)} />
        ) : (
          <InviteActions invite={row.invite} />
        ),
    });

  return (
    <>
      <DataTable
        caption="Team members"
        columns={columns}
        rows={rows}
        rowKey={(row) => (row.kind === "member" ? row.member.id : row.invite.id)}
        rowClassName={(row) =>
          row.kind === "member" && row.member.status === "inactive" ? "opacity-60" : undefined
        }
        empty={<p className="text-center text-sm text-slate-500">No one in your team yet.</p>}
      />
      {isOwner && (
        <EditMemberModal
          member={editing}
          isSelf={editing?.id === user?.id}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

/**
 * Plain text, not a pill (2026-11-24): with a pill in every cell nothing stood out. Pills are kept
 * for the exceptions (Invited, Invite expired, Inactive, No access).
 */
function UserType({ role }: { role: TeamRole }) {
  const meta = ROLE_META[role];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-slate-700">
      <Icon className="size-3.5 text-slate-500" aria-hidden />
      {meta.label}
    </span>
  );
}

/**
 * What someone can use (simplified 2026-11-23): "Full access", "No access", or a one-line summary of
 * the areas they can open, with the full list one click away, instead of a chip per area.
 */
function Permissions({ role, access }: { role: TeamRole; access: AccessMap }) {
  const { firmType } = useFirm();
  if (role === "company_admin" || accessSummary(access, firmType) === "Full access")
    return <span className="text-sm font-medium text-slate-800">Full access</span>;
  // Only this organisation's areas; an area missing from older saved access counts as No access.
  const areas = areasFor(firmType);
  const open = areas.filter((area) => (access[area.key] ?? "none") !== "none");
  if (!open.length)
    return <span className={cn(PILL, ACCESS_LEVEL_META.none.className)}>No access</span>;
  const full = open.filter((area) => access[area.key] === "full").length;
  const view = open.length - full;
  return (
    <details className="group text-sm">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="block font-medium text-slate-800">
          {open.length} of {areas.length} areas
        </span>
        <span className="whitespace-nowrap text-xs text-slate-500">
          {[full ? `${full} full` : null, view ? `${view} view only` : null].filter(Boolean).join(" · ")}
        </span>
        <span className="ml-2 text-xs font-medium text-accent-text group-open:hidden">Show</span>
        <span className="ml-2 hidden text-xs font-medium text-accent-text group-open:inline">Hide</span>
      </summary>
      <ul className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2" aria-label="Permissions">
        {open.map((area) => (
          <li key={area.key} className="flex justify-between gap-2">
            <span className="text-slate-700">{area.label}</span>
            <span className={access[area.key] === "full" ? "font-medium text-emerald-700" : "text-slate-500"}>
              {ACCESS_LEVEL_META[access[area.key]].label}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Status({ row }: { row: Row }) {
  if (row.kind === "invite")
    return row.invite.status === "expired" ? (
      <span className={cn(PILL, "whitespace-nowrap border-rose-200 bg-rose-50 text-rose-700")}>Invite expired</span>
    ) : (
      <span className={cn(PILL, "border-amber-200 bg-amber-50 text-amber-800")}>
        <Clock className="mr-1 size-3" aria-hidden />
        Invited
      </span>
    );
  return row.member.status === "active" ? (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
      Active
    </span>
  ) : (
    <span className={cn(PILL, "border-slate-200 bg-slate-50 text-slate-500")}>
      <MinusCircle className="mr-1 size-3" aria-hidden />
      Inactive
    </span>
  );
}

function MemberActions({ member, onEdit }: { member: TeamMember; onEdit: () => void }) {
  const name = memberName(member) || member.email;
  return (
    <div className="flex justify-end">
      <Button size="sm" variant="plain" onClick={onEdit} aria-label={`Edit ${name}`}>
        Edit
      </Button>
    </div>
  );
}

function InviteActions({ invite }: { invite: TeamInvite }) {
  const resend = useResendInvite();
  const revoke = useRevokeInvite();
  const copy = useCopyInviteLink();
  const showToast = useToast();
  const onError = (error: unknown) =>
    showToast(getErrorMessage(error, "Could not update the invitation."));
  return (
    <div className="flex flex-wrap justify-end gap-1">
      {invite.status === "pending" ? (
        <Button
          size="sm"
          variant="plain"
          leadingIcon={<Link2 aria-hidden />}
          onClick={() => void copy(invite)}
        >
          Copy link
        </Button>
      ) : (
        <Button
          size="sm"
          variant="plain"
          leadingIcon={<RotateCw aria-hidden />}
          loading={resend.isPending}
          onClick={() =>
            resend.mutate(invite.id, {
              onSuccess: (overview) => {
                const renewed = overview.invites.find((i) => i.id === invite.id);
                showToast(
                  `New link made for ${invite.email}${renewed ? `, valid until ${formatDate(renewed.expires_at)}` : ""}`,
                );
              },
              onError,
            })
          }
        >
          New link
        </Button>
      )}
      <Button
        size="sm"
        variant="destructive-plain"
        loading={revoke.isPending}
        onClick={() =>
          revoke.mutate(invite.id, {
            onSuccess: () => showToast(`Invitation to ${invite.email} withdrawn`),
            onError,
          })
        }
      >
        Withdraw
      </Button>
    </div>
  );
}

/** The account owner's edit: user type and permissions. Names and job titles are each person's own. */
function EditMemberModal({
  member,
  isSelf,
  onClose,
}: {
  member: TeamMember | null;
  isSelf: boolean;
  onClose: () => void;
}) {
  const update = useUpdateTeamMember();
  const setStatus = useUpdateTeamMember();
  const showToast = useToast();
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);
  const { firmType, memberRole, roleOptions } = useFirm();
  const [role, setRole] = useState<TeamRole>(memberRole);
  const [access, setAccess] = useState<AccessMap>(fullAccessFor(firmType));
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  if (member && loadedFor !== member.id) {
    setLoadedFor(member.id);
    setRole(member.role);
    setAccess(member.access);
  }
  const close = () => {
    setLoadedFor(null);
    setConfirmingDeactivate(false);
    update.reset();
    setStatus.reset();
    onClose();
  };
  const active = member?.status === "active";
  const name = member ? memberName(member) || member.email : "";
  /** Takes effect straight away, separately from Save changes. */
  const toggleStatus = () =>
    member &&
    setStatus.mutate(
      { id: member.id, payload: { status: active ? "inactive" : "active" } },
      {
        onSuccess: () => {
          showToast(`${name} ${active ? "deactivated" : "activated"}`);
          close();
        },
      },
    );
  const save = () =>
    member &&
    update.mutate(
      {
        id: member.id,
        payload: { ...(isSelf ? {} : { role }), ...(role !== "company_admin" ? { access } : {}) },
      },
      {
        onSuccess: () => {
          showToast(`${memberName(member) || member.email} updated`);
          close();
        },
      },
    );

  return (
    <Modal
      open={member !== null}
      onClose={close}
      size="lg"
      title={member ? `Edit ${memberName(member) || member.email}` : "Edit team member"}
      description={member?.email}
      footer={
        <ModalActions className="md:justify-between">
          {!isSelf && member ? (
            confirmingDeactivate ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-600">They won't be able to sign in.</span>
                <Button variant="destructive" loading={setStatus.isPending} onClick={toggleStatus}>
                  Deactivate {name}
                </Button>
                <Button variant="plain" onClick={() => setConfirmingDeactivate(false)}>
                  Keep active
                </Button>
              </div>
            ) : active ? (
              <Button
                variant="destructive-plain"
                leadingIcon={<UserX aria-hidden />}
                onClick={() => setConfirmingDeactivate(true)}
              >
                Deactivate
              </Button>
            ) : (
              <Button
                variant="confirm"
                leadingIcon={<UserCheck aria-hidden />}
                loading={setStatus.isPending}
                onClick={toggleStatus}
              >
                Activate
              </Button>
            )
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 md:flex-row">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button loading={update.isPending} onClick={save}>
              Save changes
            </Button>
          </div>
        </ModalActions>
      }
    >
      <div className="flex flex-col gap-4">
        <Select
          label="User type"
          value={role}
          disabled={isSelf}
          helperText={isSelf ? "You can't change your own user type." : ROLE_META[role].description}
          onChange={(e) => setRole(e.target.value as TeamRole)}
          options={roleOptions}
        />
        {role !== "company_admin" ? (
          <AccessGrid value={access} onChange={setAccess} firmType={firmType} />
        ) : (
          <p className="text-xs text-slate-500">An account owner has full access to everything.</p>
        )}
        {member && member.status === "inactive" && (
          <Alert tone="warning">
            {name}'s account is deactivated, so they can't sign in. Activate it to let them back in.
          </Alert>
        )}
        {(update.error ?? setStatus.error) && (
          <Alert tone="danger">
            {getErrorMessage(update.error ?? setStatus.error, "Could not save the changes.")}
          </Alert>
        )}
      </div>
    </Modal>
  );
}

/** Invite by email. User type and permissions start at Standard with full access, and can be set here or later. */
function InviteModal({
  open,
  onClose,
  organisation,
}: {
  open: boolean;
  onClose: () => void;
  organisation: string;
}) {
  const invite = useInviteTeamMember();
  const showToast = useToast();
  const { firmType, memberRole, roleOptions, noun } = useFirm();
  const blank = { email: "", role: memberRole as TeamRole, access: fullAccessFor(firmType) as AccessMap };
  const [form, setForm] = useState(blank);
  const [sent, setSent] = useState<TeamInvite | null>(null);
  const close = () => {
    setForm(blank);
    invite.reset();
    onClose();
  };
  const email = form.email.trim().toLowerCase();
  const send = () =>
    invite.mutate(form, {
      onSuccess: (overview) => {
        showToast(`Invitation created for ${email}`);
        setSent(overview.invites.find((i) => i.email === email) ?? null);
        close();
      },
    });
  const permissionsSummary =
    form.role === "company_admin" ? "Full access" : accessSummary(form.access, firmType);

  return (
    <>
      <Modal
        open={open}
        onClose={close}
        size="lg"
        title="Invite team member"
        description={`Enter their email and we'll make an invitation link to join ${organisation || `your ${noun}`}. The link expires after a set time, shown in the list. They add their name and the rest of their profile themselves.`}
        footer={
          <ModalActions>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              loading={invite.isPending}
              disabled={!email}
              onClick={send}
              leadingIcon={<UserPlus aria-hidden />}
            >
              Send invitation
            </Button>
          </ModalActions>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (email) send();
          }}
        >
          <TextField
            label="Email address"
            type="email"
            required
            autoFocus
            autoComplete="off"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={firmType === "underwriter" ? "name@yourfirm.co.uk" : "name@yourbrokerage.co.uk"}
          />
          <Disclosure
            variant="inline"
            summary={`User type and permissions: ${ROLE_META[form.role].label}, ${permissionsSummary.toLowerCase()}`}
          >
            <div className="flex flex-col gap-4">
              <Select
                label="User type"
                value={form.role}
                helperText={ROLE_META[form.role].description}
                onChange={(e) => setForm({ ...form, role: e.target.value as TeamRole })}
                options={roleOptions}
              />
              {form.role !== "company_admin" ? (
                <AccessGrid
                  firmType={firmType}
                  value={form.access}
                  onChange={(access) => setForm({ ...form, access })}
                />
              ) : (
                <p className="text-xs text-slate-500">
                  Another account owner has full access and can manage the team with you.
                </p>
              )}
            </div>
          </Disclosure>
          {invite.isError && (
            <Alert tone="danger">
              {getErrorMessage(invite.error, "Could not send the invitation.")}
            </Alert>
          )}
          <button type="submit" hidden />
        </form>
      </Modal>
      <InviteLinkModal invite={sent} title="Invitation created" onClose={() => setSent(null)} />
    </>
  );
}
