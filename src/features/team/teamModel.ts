import { Crown, Shield, type LucideIcon } from "lucide-react";
import type { InviteStatus, TeamMember, TeamRole } from "@/api/types";
import type { FirmType } from "@/lib/access";

/**
 * Team management's labels and colours (2026-11-13). Since 2026-11-17 a brokerage has its Broker
 * Account Owner (`company_admin`) and the brokers they invite, each with access chosen per area
 * (`lib/access.ts`); the old fixed Admin/Broker/Viewer permission table is gone. Since 2026-11-18 an
 * underwriter organisation has its Underwriter Account Owner and the underwriters they invite.
 */
export const ROLE_META: Record<
  TeamRole,
  { label: string; description: string; icon: LucideIcon; className: string }
> = {
  company_admin: {
    label: "Account owner",
    description:
      "The account holder: full access to everything, and manages the team and what each broker can use",
    icon: Crown,
    className: "border-slate-300 bg-slate-100 text-slate-800",
  },
  broker: {
    label: "Standard",
    description: "Uses the areas their account owner gives them, with View only or Full in each",
    icon: Shield,
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  underwriter: {
    label: "Underwriter",
    description:
      "Works on the placement desk in the areas their account owner gives them, with View only or Full in each",
    icon: Shield,
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
};

/** The role an account owner invites into this kind of organisation. */
export function memberRoleFor(firmType: FirmType | null | undefined): TeamRole {
  return firmType === "underwriter" ? "underwriter" : "broker";
}

/** The roles to choose from in this kind of organisation: Account owner, and Broker or Underwriter. */
export function roleOptionsFor(firmType: FirmType | null | undefined) {
  return (["company_admin", memberRoleFor(firmType)] as TeamRole[]).map((value) => ({
    value,
    label: ROLE_META[value].label,
  }));
}

/** Wording for the team screens, by kind of organisation (2026-11-18). */
export interface TeamCopy {
  /** "broker" or "underwriter", for sentences. */
  member: string;
  /** "Manage Brokers" or "Manage Underwriters". */
  title: string;
  /** The team screen's address: `/brokers` or `/underwriters`. */
  path: string;
  /** Example email for the invite form. */
  emailPlaceholder: string;
}

export const MANAGE_BROKERS_PATH = "/brokers";
export const MANAGE_UNDERWRITERS_PATH = "/underwriters";

export function teamCopyFor(firmType: FirmType | null | undefined): TeamCopy {
  return firmType === "underwriter"
    ? {
        member: "underwriter",
        title: "Manage Underwriters",
        path: MANAGE_UNDERWRITERS_PATH,
        emailPlaceholder: "underwriter@yourfirm.co.uk",
      }
    : {
        member: "broker",
        title: "Manage Brokers",
        path: MANAGE_BROKERS_PATH,
        emailPlaceholder: "broker@yourfirm.co.uk",
      };
}

export const INVITE_STATUS_META: Record<InviteStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "border-amber-200 bg-amber-50 text-amber-800" },
  accepted: { label: "Accepted", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  expired: { label: "Expired", className: "border-rose-200 bg-rose-50 text-rose-700" },
};

export function memberName(member: Pick<TeamMember, "first_name" | "last_name">): string {
  return [member.first_name, member.last_name].filter(Boolean).join(" ");
}

/** Where an invited person signs in for the first time: `/accept-invite/<token>`. */
export const ACCEPT_INVITE_PATH = "/accept-invite";

/** The link to pass on to someone invited (the demo sends no email). */
export function inviteLink(token: string): string {
  return `${window.location.origin}${ACCEPT_INVITE_PATH}/${token}`;
}
