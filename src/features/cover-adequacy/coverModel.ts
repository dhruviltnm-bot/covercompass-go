import type { CoverCheck, CoverGapKind, CoverResult } from "@/api/types";
import { money } from "@/lib/coverAdequacy";

export const COVER_PATH = "/cover-adequacy";
export const COVER_FILES = ".pdf,.doc,.docx,.xls,.xlsx";

/** How many gaps show before "Show all". */
export const TOP_GAPS = 3;

/** Severity colours. A band's tone comes from the config; an unknown one is plain. */
export function bandColours(tone: string | undefined) {
  switch (tone) {
    case "green":
      return { pill: "border-green/30 bg-tint-green text-green-text", fill: "bg-green", stroke: "stroke-green", track: "stroke-green/15" };
    case "orange":
      return { pill: "border-orange/30 bg-tint-orange text-orange-text", fill: "bg-orange", stroke: "stroke-orange", track: "stroke-orange/15" };
    case "red":
      return { pill: "border-red/30 bg-tint-red text-red-text", fill: "bg-red", stroke: "stroke-red", track: "stroke-red/15" };
    default:
      return { pill: "border-separator bg-fill text-label-secondary", fill: "bg-slate-400", stroke: "stroke-accent", track: "stroke-accent/15" };
  }
}

export function coverStatus(check: CoverCheck): { label: string; dot: string } {
  if (check.status === "reading") return { label: "Reading the policies…", dot: "bg-sky-500" };
  if (check.status === "review") return { label: "Policies to check", dot: "bg-amber-500" };
  const gaps = check.result?.gaps.length ?? 0;
  return gaps
    ? { label: `${gaps} cover gap${gaps === 1 ? "" : "s"}`, dot: "bg-slate-400" }
    : { label: "No cover gaps", dot: "bg-emerald-500" };
}

export const ROW_STATUS: Record<"held" | CoverGapKind, string> = {
  held: "In place",
  missing: "Not found",
  low_limit: "Limit is low",
  expired: "Expired",
  not_started: "Not started",
};

/** Missing cover matters more than a low limit. */
export function gapDot(kind: CoverGapKind): string {
  return kind === "low_limit" ? "bg-orange" : "bg-red";
}

/** "£250,000 held, £1,000,000 recommended minimum". */
export function gapFigures(gap: { kind: CoverGapKind; limit: number | null; minimum: number | null }): string | null {
  if (!gap.minimum) return null;
  return gap.kind === "low_limit"
    ? `${money(gap.limit ?? 0)} held, ${money(gap.minimum)} recommended minimum`
    : `${money(gap.minimum)} recommended minimum`;
}

export const pointsLabel = (n: number) => (n < 1 ? "under 1 point" : `${n} point${n === 1 ? "" : "s"}`);

/** One sentence on the result, in plain English. */
export function summarySentence(result: CoverResult): string {
  const held = result.rows.filter((r) => r.status === "held").length;
  if (!result.gaps.length) return `All ${result.rows.length} covers we looked for are in place.`;
  return `${held} of ${result.rows.length} covers we looked for are fully in place, with ${result.gaps.length} gap${result.gaps.length === 1 ? "" : "s"} to talk through.`;
}
