/**
 * Who can use what (2026-11-17, project owner; underwriter accounts 2026-11-18). Five kinds of sign-in:
 *
 * - **Platform admin**: creates broker accounts and underwriter accounts (each one a separate
 *   organisation with its own data) and their account owners. Does no broker or desk work itself.
 * - **Broker Account Owner**: the account holder of a brokerage. Full access to everything in it,
 *   plus inviting brokers and choosing what each of them can use.
 * - **Broker**: invited by a Broker Account Owner, with No access, View only or Full per broker area.
 * - **Underwriter Account Owner**: the account holder of an underwriter organisation. Full access to
 *   the placement desk (`/desk`), plus inviting underwriters.
 * - **Underwriter**: invited by an Underwriter Account Owner, with access per desk area.
 *
 * Shared by the mock API (which refuses changes without Full) and the screens (which hide what a
 * broker can't see). Pure, so both can use it.
 */

export type AccessLevel = "none" | "view" | "full";

export type AccessArea =
  | "submissions"
  | "quote_comparison"
  | "presentation_builder"
  | "cover_adequacy"
  | "risk_scoring"
  | "fact_finder"
  | "clients"
  | "insurer_matching"
  | "attack_intelligence"
  | "market_intelligence"
  | "documents"
  | "emails"
  | "settings";

export type AccessMap = Record<AccessArea, AccessLevel>;

/**
 * What a signed-in person is. Everyone but the platform admin belongs to one organisation (a
 * "firm"): a brokerage (`account_owner`, `broker`) or an underwriter organisation (`account_owner`,
 * `underwriter`). Which of the two an account owner holds is the firm's type.
 */
export type UserKind = "platform_admin" | "account_owner" | "broker" | "underwriter";

/** The two kinds of organisation on the platform (2026-11-18). */
export type FirmType = "broker" | "underwriter";

export interface AreaInfo {
  key: AccessArea;
  label: string;
  description: string;
  /** Nothing to change in this area, so it's only No access or View. */
  readOnly?: boolean;
}

export const ACCESS_AREAS: AreaInfo[] = [
  {
    key: "submissions",
    label: "Submissions",
    description: "Working placement submissions: risk scoring, analysis, the VRI and publishing",
  },
  {
    key: "quote_comparison",
    label: "Quote Comparison",
    description: "Comparisons, the Error Checker, Submissions & Quotes and the reports",
  },
  {
    key: "presentation_builder",
    label: "Presentation Builder",
    description: "Putting everything on a client together for insurers",
  },
  {
    key: "cover_adequacy",
    label: "Cover Adequacy Checker",
    description: "Checking a client's policies for gaps in their cover",
  },
  {
    key: "risk_scoring",
    label: "Risk Scoring",
    description: "Scoring a client's fact finder against a template",
  },
  {
    key: "fact_finder",
    label: "Fact Finder Autofill",
    description: "Filling in fact finders from last year's documents",
  },
  { key: "clients", label: "Client Management", description: "Adding and editing clients" },
  {
    key: "insurer_matching",
    label: "Insurer Matching",
    description: "Matching clients to insurers, and the appetite guides",
  },
  {
    key: "attack_intelligence",
    label: "Attack Intelligence",
    description: "Weak points in an incumbent's policy",
  },
  {
    key: "market_intelligence",
    label: "Market Intelligence",
    description: "Market figures",
    readOnly: true,
  },
  {
    key: "documents",
    label: "Documents",
    description: "Every document in the brokerage",
    readOnly: true,
  },
  { key: "emails", label: "Emails", description: "Writing emails to clients from templates" },
  {
    key: "settings",
    label: "Settings",
    description: "Fact finder templates, scoring points and comparison checklists",
  },
];

export const AREA_LABEL = Object.fromEntries(ACCESS_AREAS.map((a) => [a.key, a.label])) as Record<
  AccessArea,
  string
>;

/** The areas a brokerage's people get access to. */
export const BROKER_AREAS: AccessArea[] = [
  "quote_comparison",
  "presentation_builder",
  "cover_adequacy",
  "risk_scoring",
  "fact_finder",
  "clients",
  "insurer_matching",
  "attack_intelligence",
  "market_intelligence",
  "documents",
  "emails",
  "settings",
];

/** The areas an underwriter organisation's people get access to: the placement desk's screens. */
export const UNDERWRITER_AREAS: AccessArea[] = [
  "submissions",
  "risk_scoring",
  "insurer_matching",
  "market_intelligence",
  "settings",
];

export function areasFor(firmType: FirmType | null | undefined): AreaInfo[] {
  const keys = firmType === "underwriter" ? UNDERWRITER_AREAS : BROKER_AREAS;
  return keys.map((key) => ACCESS_AREAS.find((a) => a.key === key)!);
}

/** One level everywhere this kind of organisation has, and No access everywhere else. */
function every(level: AccessLevel, firmType: FirmType = "broker"): AccessMap {
  const map = Object.fromEntries(ACCESS_AREAS.map((a) => [a.key, "none"])) as AccessMap;
  for (const a of areasFor(firmType)) map[a.key] = a.readOnly && level === "full" ? "view" : level;
  return map;
}

export const fullAccessFor = (firmType: FirmType) => every("full", firmType);
export const viewAccessFor = (firmType: FirmType) => every("view", firmType);

/** A broker account owner's access, and the starting point when inviting a broker. */
export const FULL_ACCESS: AccessMap = every("full");
export const VIEW_ACCESS: AccessMap = every("view");
export const NO_ACCESS: AccessMap = every("none");

/**
 * A complete, valid access map from whatever was sent: unknown areas dropped, missing ones none, and
 * areas this kind of organisation doesn't have always none.
 */
export function normaliseAccess(
  input: Partial<Record<string, unknown>> | null | undefined,
  firmType: FirmType = "broker",
): AccessMap {
  const map = { ...NO_ACCESS };
  for (const area of areasFor(firmType)) {
    const value = input?.[area.key];
    if (value === "view" || value === "full" || value === "none")
      map[area.key] = area.readOnly && value === "full" ? "view" : value;
  }
  return map;
}

export function canView(access: AccessMap | null | undefined, area: AccessArea): boolean {
  return Boolean(access && access[area] !== "none");
}

export function canEdit(access: AccessMap | null | undefined, area: AccessArea): boolean {
  return Boolean(access && access[area] === "full");
}

/** "Full access", "View only", or "6 of 12 areas". */
export function accessSummary(access: AccessMap, firmType: FirmType = "broker"): string {
  const areas = areasFor(firmType);
  const full = fullAccessFor(firmType);
  const levels = areas.map((a) => access[a.key] ?? "none");
  if (areas.every((a) => access[a.key] === full[a.key])) return "Full access";
  if (levels.every((l) => l === "view")) return "View only";
  if (levels.every((l) => l === "none")) return "No access";
  const open = levels.filter((l) => l !== "none").length;
  return `${open} of ${levels.length} areas`;
}

export const ACCESS_LEVEL_META: Record<AccessLevel, { label: string; className: string }> = {
  full: { label: "Full", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  view: { label: "View only", className: "border-sky-200 bg-sky-50 text-sky-800" },
  none: { label: "No access", className: "border-slate-200 bg-white text-slate-400" },
};

/**
 * The area an API path belongs to, for the mock API's checks. Team and admin paths are separate. The
 * placement desk's paths are an area only for an underwriter organisation: a broker's own
 * submissions are open to every broker.
 */
export function areaForApiPath(path: string, firmType: FirmType = "broker"): AccessArea | null {
  if (
    firmType === "underwriter" &&
    /^\/(submissions|ai-reviews|reports|fleet-vehicles)(\/|$)/.test(path)
  )
    return "submissions";
  const rules: [RegExp, AccessArea][] = [
    [/^\/placements(\/|$)/, "quote_comparison"],
    [/^\/presentations(\/|$)/, "presentation_builder"],
    [/^\/comparison-checklists(\/|$)/, "settings"],
    [/^\/fact-finder-templates(\/|$)/, "settings"],
    [/^\/fact-finders(\/|$)/, "fact_finder"],
    [/^\/cover-checks(\/|$)/, "cover_adequacy"],
    [/^\/risk-scores(\/|$)/, "risk_scoring"],
    // The Fact Finder Checker (2026-11-20) checks against the same templates Risk Scoring uses.
    [/^\/fact-finder-comparisons(\/|$)/, "risk_scoring"],
    [/^\/clients(\/|$)/, "clients"],
    [/^\/(appetite-guides|insurer-matches)(\/|$)/, "insurer_matching"],
    [/^\/attack-analyses(\/|$)/, "attack_intelligence"],
    [/^\/market-insights(\/|$)/, "market_intelligence"],
    [/^\/market-intelligence(\/|$)/, "market_intelligence"],
    [/^\/documents(\/|$)/, "documents"],
    [/^\/emails(\/|$)/, "emails"],
  ];
  return rules.find(([pattern]) => pattern.test(path))?.[1] ?? null;
}

/** The area a screen belongs to, for the sidebar and the "View only" notice. */
export function areaForScreen(pathname: string, firmType: FirmType = "broker"): AccessArea | null {
  const desk: [string, AccessArea][] =
    firmType === "underwriter"
      ? [
          ["/desk", "submissions"],
          ["/submissions", "submissions"],
        ]
      : [];
  const rules: [string, AccessArea][] = [
    ...desk,
    ["/quote-comparison", "quote_comparison"],
    ["/presentation-builder", "presentation_builder"],
    ["/submissions-quotes", "quote_comparison"],
    ["/cover-adequacy", "cover_adequacy"],
    ["/risk-scoring", "risk_scoring"],
    ["/fact-finder-checker", "risk_scoring"],
    ["/fact-finder-autofill", "fact_finder"],
    ["/clients", "clients"],
    ["/insurer-matching", "insurer_matching"],
    ["/attack-intelligence", "attack_intelligence"],
    ["/market-intelligence", "market_intelligence"],
    ["/documents", "documents"],
    ["/emails", "emails"],
    ["/settings", "settings"],
  ];
  return (
    rules.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? null
  );
}
