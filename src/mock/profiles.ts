/**
 * "My profile" (2026-11-17), from the original Cover Compass's broker profile: each demo account's
 * own details, editable, plus figures counted from what they've done in the demo.
 */
import type { BrokerProfile, CompanyDetails } from "@/api/types";
import { DEMO_ACCOUNTS, type DemoAccount } from "@/mock/accounts";
import type { Db } from "@/mock/db";

/** What the database keeps per account; the stats are counted when asked for. */
export type StoredProfile = Omit<
  BrokerProfile,
  "id" | "email" | "stats" | "organisation_name" | "company_details"
>;

const STARTING_DETAILS: Record<string, Pick<StoredProfile, "bio" | "specialisms">> = {
  James: {
    bio: "Places commercial combined and fleet risks for owner-managed businesses.",
    specialisms: ["Fleet", "Commercial combined"],
  },
  Roger: {
    bio: "Looks after farming and rural estates, from mixed farms to equestrian.",
    specialisms: ["Agriculture", "Rural estates"],
  },
  Daniel: {
    bio: "Works with tech and professional services firms on cyber and liability.",
    specialisms: ["Cyber", "Professional indemnity"],
  },
  Sophie: {
    bio: "Leads the commercial motor and fleet desk.",
    specialisms: ["Fleet", "Haulage"],
  },
  Liam: {
    bio: "Reviews fleet submissions and their risk scores.",
    specialisms: ["Fleet"],
  },
};

/**
 * Anyone with a profile: a demo account, or someone who joined a brokerage by invite (whose first
 * and last name are known separately).
 */
export type Person = Pick<DemoAccount, "id" | "email" | "full_name" | "job_title"> & {
  first_name?: string;
  last_name?: string;
};

/** First and last name together, e.g. "Sarah" + "Mitchell" → "Sarah Mitchell". */
export function joinName(first: string, last: string): string {
  return [first.trim(), last.trim()].filter(Boolean).join(" ");
}

/** A name kept as one string: the first word is the first name, the rest the last name. */
function splitName(full: string): { first_name: string; last_name: string } {
  const [first = "", ...rest] = full.trim().split(/\s+/);
  return { first_name: first, last_name: rest.join(" ") };
}

export function seedProfiles(accounts: Person[]): Record<string, StoredProfile> {
  return Object.fromEntries(
    accounts.map((a) => [
      a.id,
      {
        ...(a.first_name !== undefined
          ? { first_name: a.first_name, last_name: a.last_name ?? "" }
          : splitName(a.full_name)),
        full_name: a.full_name,
        job_title: a.job_title,
        department: null,
        phone: null,
        bio: STARTING_DETAILS[a.full_name]?.bio ?? null,
        specialisms: STARTING_DETAILS[a.full_name]?.specialisms ?? [],
        updated_at: null,
      },
    ]),
  );
}

/** The account's stored profile, or its starting one if it has none yet. */
export function storedProfile(db: Db, account: Person): StoredProfile {
  const stored = db.profiles[account.id];
  if (!stored) return seedProfiles([account])[account.id];
  // Profiles saved before first and last name were separate (2026-11-17) kept one name.
  const named =
    stored.first_name === undefined ? { ...stored, ...splitName(stored.full_name) } : stored;
  return { ...named, department: named.department ?? null };
}

/**
 * The full profile. Records keep the creator by name or by account id depending on the feature,
 * so both count; clients have no owner in the demo, so the brokerage's total is shown.
 */
export function profileFor(
  db: Db,
  account: Person,
  organisationName: string | null,
  companyDetails: CompanyDetails | null = null,
): BrokerProfile {
  const stored = storedProfile(db, account);
  const mine = (by: string | null | undefined) =>
    by === account.id || by === account.full_name || by === stored.full_name;
  return {
    id: account.id,
    email: account.email,
    ...stored,
    organisation_name: organisationName || null,
    company_details: companyDetails,
    stats: {
      clients: db.clients.length,
      comparisons: db.placements.filter((p) => mine(p.audit[0]?.by)).length,
      risk_scores: db.riskScores.filter((r) => mine(r.created_by)).length,
      fact_finders: db.factFinders.filter((f) => mine(f.created_by)).length,
      emails_sent: db.emails.filter((e) => mine(e.sent_by)).length,
    },
  };
}

export const COMPANY_DETAIL_KEYS = [
  "registration_number",
  "vat_number",
  "address_line_1",
  "address_line_2",
  "town",
  "county",
  "postcode",
  "country",
  "phone",
  "website",
  "logo",
] as const satisfies readonly (keyof CompanyDetails)[];

/**
 * An organisation's details with every field present (older data has none). Contact details saved
 * before the two versions were merged (2026-11-18: `address`, `city`) move to the registered address.
 */
export function companyDetailsOf(
  details: (Partial<CompanyDetails> & { address?: string | null; city?: string | null }) | undefined,
): CompanyDetails {
  const d = { ...details, address_line_1: details?.address_line_1 ?? details?.address, town: details?.town ?? details?.city };
  return Object.fromEntries(COMPANY_DETAIL_KEYS.map((k) => [k, d[k] ?? null])) as unknown as CompanyDetails;
}

/**
 * Name shown for a record's creator, whether it was stored as a person's id or a name: their
 * profile name, else their name in the team, else a demo account's.
 */
export function personName(db: Db, by: string | null | undefined): string | null {
  if (!by) return null;
  const profile = db.profiles[by];
  if (profile) return profile.full_name;
  const member = db.team.members.find((m) => m.id === by);
  if (member) return [member.first_name, member.last_name].filter(Boolean).join(" ");
  return DEMO_ACCOUNTS.find((a) => a.id === by)?.full_name ?? by;
}

/**
 * A person's name wherever they work (2026-11-18): the placement desk is shared across the platform,
 * so a submission's broker and the underwriter who worked on it are in different organisations.
 */
export function personNameAnywhere(workspaces: Db[], by: string | null | undefined): string | null {
  if (!by) return null;
  const home = workspaces.find((db) => db.profiles[by] || db.team.members.some((m) => m.id === by));
  if (home) return personName(home, by);
  return DEMO_ACCOUNTS.find((a) => a.id === by)?.full_name ?? by;
}
