/**
 * Cover Adequacy scoring (2026-11-25): how well a client is protected, from the cover they hold
 * against an expected list. Rules only and deterministic: the same policies, config and date always
 * give the same score. Everything that can be tuned is in `config/cover-adequacy.json` (PLACEHOLDER
 * values). Separate from risk scoring (`templateScoring.ts`) on purpose, and shares nothing with it.
 */
import type { CoverGap, CoverPolicy, CoverResult, CoverRow } from "@/api/types";
import defaultConfig from "@/config/cover-adequacy.json";

export interface ExpectedCover {
  key: string;
  label: string;
  description: string;
  /** Recommended minimum limit in pounds; null when the limit isn't checked. */
  minimum: number | null;
  weight: number;
  /** Only expected for these industries; null for everyone. */
  industries: string[] | null;
  /** A question to open the conversation with the client. */
  ask: string;
}

export interface CoverAdequacyConfig {
  version: string;
  /** The most of a cover's weight a limit that's too low can lose (0 to 1). */
  low_limit_max_share: number;
  bands: { key: string; label: string; min: number; tone: string }[];
  covers: ExpectedCover[];
}

export const COVER_CONFIG: CoverAdequacyConfig = defaultConfig;

export const money = (n: number) => `£${n.toLocaleString("en-GB")}`;

export function coverLabel(key: string | null, config = COVER_CONFIG): string {
  return config.covers.find((c) => c.key === key)?.label ?? "Other cover";
}

export function expectedCovers(industry: string | null, config = COVER_CONFIG): ExpectedCover[] {
  return config.covers.filter(
    (c) => !c.industries || (industry !== null && c.industries.includes(industry)),
  );
}

/** What stops a policy being scored, in plain English; empty when it's ready. */
export function policyProblems(p: CoverPolicy, config = COVER_CONFIG): string[] {
  const problems: string[] = [];
  const cover = config.covers.find((c) => c.key === p.cover);
  if (!p.cover) problems.push("Choose the type of cover.");
  if (p.limit !== null && !(p.limit > 0)) problems.push("The limit must be more than £0.");
  if (cover?.minimum && p.limit === null) problems.push("Enter the limit.");
  if (!p.start_date) problems.push("Enter the start date.");
  if (!p.expiry_date) problems.push("Enter the expiry date.");
  if (p.start_date && p.expiry_date && p.expiry_date < p.start_date)
    problems.push("The expiry date is before the start date.");
  return problems;
}

/** In force on a day (YYYY-MM-DD): started, and not past its expiry date. */
export function inForce(p: CoverPolicy, day: string): boolean {
  return Boolean(p.start_date && p.expiry_date && p.start_date <= day && day <= p.expiry_date);
}

/**
 * The score out of 100, the cover held against what's expected, and the gaps, biggest first. Null
 * when there are no policies: nothing uploaded isn't the same as nothing covered. Two policies of one
 * type count at the higher limit, and one that has expired or hasn't started isn't held.
 */
export function scoreCover(
  policies: CoverPolicy[],
  industry: string | null,
  day: string,
  config: CoverAdequacyConfig = COVER_CONFIG,
): CoverResult | null {
  if (!policies.length) return null;
  const expected = expectedCovers(industry, config);
  const totalWeight = expected.reduce((t, c) => t + c.weight, 0);
  if (!totalWeight) return null;

  const lost: { cover: ExpectedCover; kind: CoverGap["kind"]; held: CoverPolicy | null; exact: number }[] = [];
  const rows: CoverRow[] = expected.map((cover) => {
    const all = policies.filter((p) => p.cover === cover.key);
    const held =
      all.filter((p) => inForce(p, day)).sort((a, b) => (b.limit ?? 0) - (a.limit ?? 0))[0] ?? null;
    let status: CoverRow["status"] = "held";
    let share = 0;
    if (!held) {
      status = all.length ? (all.some((p) => p.start_date && p.start_date > day) ? "not_started" : "expired") : "missing";
      share = 1;
    } else if (cover.minimum && (held.limit ?? 0) < cover.minimum) {
      status = "low_limit";
      share = config.low_limit_max_share * (1 - (held.limit ?? 0) / cover.minimum);
    }
    if (status !== "held") lost.push({ cover, kind: status, held: held ?? all[0] ?? null, exact: (100 * cover.weight * share) / totalWeight });
    return {
      key: cover.key,
      label: cover.label,
      status,
      insurer: held?.insurer ?? null,
      limit: held?.limit ?? null,
      minimum: cover.minimum,
      expiry_date: held?.expiry_date ?? null,
    };
  });

  // Whole points that add up exactly: round down, then give the spare points to the largest remainders.
  const target = Math.round(lost.reduce((t, l) => t + l.exact, 0));
  const points = lost.map((l) => Math.floor(l.exact));
  const spare = Math.max(0, target - points.reduce((t, n) => t + n, 0));
  lost
    .map((l, i) => ({ i, r: l.exact - Math.floor(l.exact) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .slice(0, spare)
    .forEach(({ i }) => (points[i] += 1));

  const total = 100 - points.reduce((t, n) => t + n, 0);
  const gaps: CoverGap[] = lost
    .map((l, i) => ({ ...l, points: points[i] }))
    .sort((a, b) => b.exact - a.exact)
    .map(({ cover, kind, held, points: lostPoints }) => ({
      key: cover.key,
      label: cover.label,
      kind,
      title: gapTitle(cover.label, kind),
      description: cover.description,
      limit: held?.limit ?? null,
      minimum: cover.minimum,
      points: lostPoints,
      ask: cover.ask,
    }));
  const band = [...config.bands].sort((a, b) => b.min - a.min).find((b) => total >= b.min);
  return {
    total,
    band: band ? { label: band.label, tone: band.tone } : null,
    rows,
    gaps,
    rules_version: config.version,
    scored_on: day,
  };
}

function gapTitle(label: string, kind: CoverGap["kind"]): string {
  const lower = label.charAt(0).toLowerCase() + label.slice(1);
  if (kind === "missing") return `No ${lower} cover`;
  if (kind === "expired") return `${label} cover has expired`;
  if (kind === "not_started") return `${label} cover hasn't started yet`;
  return `${label} limit below recommended minimum`;
}
