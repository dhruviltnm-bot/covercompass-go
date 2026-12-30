import type { PlanTier } from "@/api/types";

/** The platform admin's home (2026-11-18): figures across the platform. */
export const ADMIN_OVERVIEW_PATH = "/admin/overview";
/** The brokerages on the platform (2026-11-17). */
export const ADMIN_ACCOUNTS_PATH = "/admin/broker-accounts";
/** The platform admin's underwriter organisations (2026-11-18). */
export const ADMIN_UNDERWRITER_ACCOUNTS_PATH = "/admin/underwriter-accounts";
/** One organisation in full (2026-11-18). */
export const ADMIN_ACCOUNT_PATH = "/admin/accounts";
export const ADMIN_REPORTS_PATH = "/admin/reports";
export const ADMIN_SETTINGS_PATH = "/admin/settings";

export const accountPath = (id: string) => `${ADMIN_ACCOUNT_PATH}/${id}`;

/** Where each kind of user starts: the platform admin on its Overview, everyone else on the Dashboard. */
export function homeFor(roles: readonly string[]): string {
  return roles.includes("super_admin") ? ADMIN_OVERVIEW_PATH : "/dashboard";
}

export const TIER_LABEL: Record<PlanTier, string> = {
  basic: "Basic",
  professional: "Professional",
  enterprise: "Enterprise",
};

export const TIER_OPTIONS = (Object.keys(TIER_LABEL) as PlanTier[]).map((value) => ({
  value,
  label: TIER_LABEL[value],
}));

/** "4 of 10", or "4, no limit". */
export function usersAgainstLimit(used: number, max: number | null): string {
  return max === null ? `${used}, no limit` : `${used} of ${max}`;
}

/** "4 of 10 people", or "4 people, no limit". */
export function peopleAgainstLimit(used: number, max: number | null): string {
  const noun = (n: number) => (n === 1 ? "person" : "people");
  return max === null ? `${used} ${noun(used)}, no limit` : `${used} of ${max} ${noun(max)}`;
}

/** A user-limit field's text as the API's value: blank means no limit. */
export function limitFromText(text: string): number | null {
  const trimmed = text.trim();
  return trimmed ? Number(trimmed) : null;
}

/** "£12,450", or "–". */
export function formatPounds(value: number | null): string {
  return value === null ? "–" : `£${value.toLocaleString("en-GB")}`;
}
