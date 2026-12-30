/**
 * Team management on the mock API (2026-11-13), rebuilt from the existing Cover Compass app
 * (cover-compass25: BrokerManagement, CompanyManagement, company_invites and send-company-invite).
 *
 * Since 2026-11-17 each brokerage has its own team: its **Broker Account Owner** (`company_admin`)
 * and the brokers they invite (`broker`), each with an access level per area (`lib/access.ts`).
 * Invites expire (7 days by default; the platform admin's System settings since 2026-11-18); their status is worked out from the dates, as in the original. Since
 * 2026-11-17 an invite is a link (`/accept-invite/<token>`): the demo sends no email, so the owner
 * copies the link and passes it on, and the invited person opens it and chooses a password.
 */
import type { InviteStatus, TeamInvite, TeamMember } from "@/api/types";
import { DEMO_ACCOUNTS, UNDERWRITER_DEMO_ACCOUNTS } from "@/mock/accounts";
import {
  BROKER_AREAS,
  FULL_ACCESS,
  VIEW_ACCESS,
  fullAccessFor,
  viewAccessFor,
  type AccessMap,
} from "@/lib/access";

/** The example brokerage that holds the demo data. */
export const ORGANISATION_NAME = "Cover Compass Demo Brokers";
/** The example underwriter organisation (2026-11-18). */
export const UNDERWRITER_ORGANISATION_NAME = "Northgate Underwriting";
export const INVITE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export interface DbTeamInvite extends Omit<TeamInvite, "status"> {
  accepted_at: string | null;
}

export interface DbTeam {
  members: TeamMember[];
  invites: DbTeamInvite[];
}

/** The secret part of an invite link: 32 random hex characters, so it can't be guessed. */
export function inviteToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function inviteStatus(invite: DbTeamInvite, now = Date.now()): InviteStatus {
  if (invite.accepted_at) return "accepted";
  return new Date(invite.expires_at).getTime() < now ? "expired" : "pending";
}

/** Sarah's: an account handler who works on clients and fact finders only. */
const HANDLER_ACCESS: AccessMap = {
  ...VIEW_ACCESS,
  clients: "full",
  fact_finder: "full",
  emails: "full",
  attack_intelligence: "none",
  market_intelligence: "none",
};

export function emptyTeam(): DbTeam {
  return { members: [], invites: [] };
}

export function seedTeam(now: number): DbTeam {
  const at = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
  const [james, roger, daniel, jeevan] = DEMO_ACCOUNTS;
  const account = (
    a: (typeof DEMO_ACCOUNTS)[number],
    last: string,
    role: TeamMember["role"],
    access: AccessMap,
    logins: number,
    joined: number,
  ): TeamMember => ({
    id: a.id,
    first_name: a.full_name,
    last_name: last,
    email: a.email,
    job_title: a.job_title,
    role,
    status: "active",
    access,
    can_sign_in: true,
    last_login_at: at(0.1 * logins),
    login_count: logins * 7,
    joined_at: at(joined),
  });
  const members: TeamMember[] = [
    // All three demo accounts are owners, with full access (2026-11-20, project owner).
    account(roger, "", "company_admin", FULL_ACCESS, 3, 110),
    account(james, "", "company_admin", FULL_ACCESS, 2, 95),
    account(daniel, "", "company_admin", FULL_ACCESS, 5, 60),
    account(jeevan, "", "company_admin", FULL_ACCESS, 1, 3),
    {
      id: crypto.randomUUID(),
      first_name: "Sarah",
      last_name: "Mitchell",
      email: "sarah.mitchell@covercompass.co.uk",
      job_title: "Account Handler",
      role: "broker",
      status: "active",
      access: HANDLER_ACCESS,
      can_sign_in: false,
      last_login_at: at(2),
      login_count: 41,
      joined_at: at(80),
    },
    {
      id: crypto.randomUUID(),
      first_name: "Tom",
      last_name: "Reid",
      email: "tom.reid@covercompass.co.uk",
      job_title: "Claims Handler",
      role: "broker",
      status: "inactive",
      access: VIEW_ACCESS,
      can_sign_in: false,
      last_login_at: at(45),
      login_count: 12,
      joined_at: at(200),
    },
  ];
  const invites: DbTeamInvite[] = [
    {
      id: crypto.randomUUID(),
      email: "priya.shah@covercompass.co.uk",
      role: "broker",
      access: FULL_ACCESS,
      invite_token: inviteToken(),
      invited_by: roger.full_name,
      created_at: at(2),
      expires_at: new Date(now - 2 * DAY + INVITE_DAYS * DAY).toISOString(),
      accepted_at: null,
    },
    {
      id: crypto.randomUUID(),
      email: "mark.evans@covercompass.co.uk",
      role: "broker",
      access: VIEW_ACCESS,
      invite_token: inviteToken(),
      invited_by: roger.full_name,
      created_at: at(12),
      expires_at: new Date(now - 12 * DAY + INVITE_DAYS * DAY).toISOString(),
      accepted_at: null,
    },
  ];
  return { members, invites };
}

/**
 * Liam's access in the demo data (2026-11-18): an underwriter who works submissions and risk scores
 * but can't change the organisation's templates and scoring points.
 */
export const LIAM_ACCESS: AccessMap = {
  ...fullAccessFor("underwriter"),
  insurer_matching: "view",
  settings: "view",
};

/** The example underwriter organisation's team: Sophie (owner), Liam, and an invite waiting. */
export function seedUnderwriterTeam(now: number): DbTeam {
  const at = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
  const [sophie, liam] = UNDERWRITER_DEMO_ACCOUNTS;
  const member = (
    a: (typeof UNDERWRITER_DEMO_ACCOUNTS)[number],
    role: TeamMember["role"],
    access: AccessMap,
    logins: number,
    joined: number,
  ): TeamMember => ({
    id: a.id,
    first_name: a.full_name,
    last_name: "",
    email: a.email,
    job_title: a.job_title,
    role,
    status: "active",
    access,
    can_sign_in: true,
    last_login_at: at(0.1 * logins),
    login_count: logins * 6,
    joined_at: at(joined),
  });
  return {
    members: [
      member(sophie, "company_admin", fullAccessFor("underwriter"), 2, 90),
      member(liam, "underwriter", LIAM_ACCESS, 4, 45),
    ],
    invites: [
      {
        id: crypto.randomUUID(),
        email: "hannah.cole@northgateunderwriting.co.uk",
        role: "underwriter",
        access: viewAccessFor("underwriter"),
        invite_token: inviteToken(),
        invited_by: sophie.full_name,
        created_at: at(1),
        expires_at: new Date(now - DAY + INVITE_DAYS * DAY).toISOString(),
        accepted_at: null,
      },
    ],
  };
}

/**
 * An access map saved before the Cover Adequacy Checker (2026-11-25): it replaced Risk Scoring for
 * brokers, so it starts at whatever they had there.
 */
function withCoverAdequacy(access: AccessMap): AccessMap {
  return access.cover_adequacy ? access : { ...access, cover_adequacy: access.risk_scoring ?? "none" };
}

/**
 * An access map saved before Presentation Builder (2026-11-25) has no level for it: whoever had one
 * level everywhere keeps it there too; anyone else starts with No access until the owner says.
 */
function withPresentationBuilder(access: AccessMap): AccessMap {
  if (access.presentation_builder) return access;
  const same = [FULL_ACCESS, VIEW_ACCESS].find((map) =>
    BROKER_AREAS.every((a) => a === "presentation_builder" || access[a] === map[a]),
  );
  return { ...access, presentation_builder: same?.presentation_builder ?? "none" };
}

/**
 * Whatever an older demo database holds, in today's shape: the old `viewer` role becomes a broker
 * with View only everywhere, and anyone without an access map gets the one their role implies.
 */
/**
 * Makes Roger, James and Daniel Broker Account Owners with full access (2026-11-20, project owner;
 * James and Daniel were brokers, Daniel with limited access). Run once on data saved before then
 * (`db.ts`), so an owner later changed in the demo stays changed.
 */
export function promoteDemoOwners(team: DbTeam): void {
  const ids = new Set(DEMO_ACCOUNTS.map((a) => a.id));
  for (const member of team.members) {
    if (!ids.has(member.id)) continue;
    member.role = "company_admin";
    member.access = FULL_ACCESS;
    member.status = "active";
  }
}

/**
 * Adds any demo account the brokerage's team doesn't have yet (Jeevan, 2026-11-23) as a Broker
 * Account Owner with full access, so data saved before then gets him without a Reset demo data.
 * Returns true when it added someone.
 */
export function addMissingDemoOwners(team: DbTeam, now: number = Date.now()): boolean {
  const have = new Set(team.members.map((m) => m.id));
  const missing = DEMO_ACCOUNTS.filter((a) => !have.has(a.id));
  const joined = new Date(now).toISOString();
  for (const a of missing) {
    team.members.push({
      id: a.id,
      first_name: a.full_name,
      last_name: "",
      email: a.email,
      job_title: a.job_title,
      role: "company_admin",
      status: "active",
      access: FULL_ACCESS,
      can_sign_in: true,
      last_login_at: null,
      login_count: 0,
      joined_at: joined,
    });
  }
  return missing.length > 0;
}

export function upgradeTeam(team: DbTeam): DbTeam {
  const upgrade = <T extends { role: string; access?: AccessMap }>(
    p: T,
  ): T & { role: TeamMember["role"]; access: AccessMap } => {
    const wasViewer = p.role === "viewer";
    const role: TeamMember["role"] =
      p.role === "company_admin" || p.role === "underwriter" ? p.role : "broker";
    return {
      ...p,
      role,
      access:
        role === "company_admin"
          ? FULL_ACCESS
          : withPresentationBuilder(withCoverAdequacy(p.access ?? (wasViewer ? VIEW_ACCESS : FULL_ACCESS))),
    };
  };
  // Teams (groups of brokers) were dropped on 2026-11-18: older data loses them here.
  const { members, invites } = team;
  return {
    members: members.map(({ team_id: _team, ...m }: TeamMember & { team_id?: unknown }) =>
      upgrade(m),
    ),
    invites: invites.map((i) => upgradeInvite(upgrade(i))),
  };
}

/** An invite saved before links replaced codes keeps working: its code becomes its link token. */
export function upgradeInvite<T extends { invite_token?: string; invite_code?: string }>(
  invite: T,
): T & { invite_token: string } {
  const { invite_code, ...rest } = invite;
  return { ...(rest as T), invite_token: invite.invite_token ?? invite_code ?? inviteToken() };
}
