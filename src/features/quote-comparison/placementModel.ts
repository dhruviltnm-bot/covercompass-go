import { ClipboardCheck, FileSearch, Scale, type LucideIcon } from "lucide-react";
import type { ComparisonInsurer, ComparisonRow, ComparisonStage, FindingSeverity, Placement, PlacementStage, VarianceTone } from "@/api/types";
import { cn } from "@/lib/cn";
import { ERROR_CHECKS } from "@/lib/errorChecker";

export const QUOTE_COMPARISON_PATH = "/quote-comparison";

/** The three checks, in the order the team works through them (project owner, 2026-11-11). */
export const STAGES: {
  key: ComparisonStage;
  number: number;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    key: "quotes",
    number: 1,
    label: "Error Checker",
    short: "Error Checker",
    description: "Do the quotes all match? Same sums insured, perils, sections, vehicles, drivers and working dogs, before any comparison.",
    icon: ClipboardCheck,
  },
  {
    key: "excesses",
    number: 2,
    label: "Compare the Excesses",
    short: "Excesses",
    description: "Highlight any increased or unusual excesses which could affect our recommendation.",
    icon: Scale,
  },
  {
    key: "wordings",
    number: 3,
    label: "Compare the Policy Wordings",
    short: "Wordings",
    description: "Highlight the important extensions, inner limits, definitions and exclusions that differ between insurers.",
    icon: FileSearch,
  },
];

export function stageLabel(stage: PlacementStage): string {
  if (stage === "complete") return "Complete";
  if (stage === "reading") return "Reading";
  const found = STAGES.find((s) => s.key === stage);
  return found ? `Stage ${found.number} (${found.short})` : stage;
}

export const SEVERITY_ORDER: FindingSeverity[] = ["high", "medium", "low", "ok"];

export const SEVERITY_LABEL: Record<FindingSeverity, string> = {
  high: "Must resolve",
  medium: "Check",
  low: "Minor",
  ok: "No issue",
};

/** Pill classes for a finding, per DESIGN.md's discrepancy colours. */
export function severityPill(severity: FindingSeverity): string {
  return cn(
    "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
    severity === "high" && "border-rose-200 bg-rose-50 text-rose-700",
    severity === "medium" && "border-amber-200 bg-amber-50 text-amber-800",
    severity === "low" && "border-slate-200 bg-slate-100 text-slate-600",
    severity === "ok" && "border-emerald-200 bg-emerald-50 text-emerald-700",
  );
}

export function severityEdge(severity: FindingSeverity): string {
  return severity === "high"
    ? "border-l-rose-500"
    : severity === "medium"
      ? "border-l-amber-500"
      : severity === "low"
        ? "border-l-slate-300"
        : "border-l-emerald-500";
}

/** The differences that matter (high and medium), worst first, in stage order. */
export function keyDifferences(placement: Placement, stage?: ComparisonStage): ComparisonRow[] {
  const rank = (r: ComparisonRow) => STAGES.findIndex((s) => s.key === r.stage) * 10 + SEVERITY_ORDER.indexOf(r.severity);
  return placement.rows
    .filter((r) => (r.severity === "high" || r.severity === "medium") && (!stage || r.stage === stage))
    .sort((a, b) =>
      stage ? SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) : rank(a) - rank(b),
    );
}

export function countBy(placement: Placement, stage?: ComparisonStage): Record<FindingSeverity, number> {
  const counts: Record<FindingSeverity, number> = { high: 0, medium: 0, low: 0, ok: 0 };
  for (const row of placement.rows) if (!stage || row.stage === stage) counts[row.severity] += 1;
  return counts;
}

export function insurerNames(placement: Placement): string {
  return placement.insurers.map((i) => i.name).join(" vs ");
}

export function toneDot(tone: VarianceTone): string {
  return tone === "red" ? "bg-rose-500" : tone === "green" ? "bg-emerald-500" : tone === "amber" ? "bg-amber-500" : "bg-slate-400";
}

export function toneStatusText(tone: VarianceTone): string {
  return tone === "red" ? "text-rose-700" : tone === "green" ? "text-emerald-700" : tone === "amber" ? "text-amber-700" : "text-slate-600";
}

export type CheckStatus = "pass" | "check" | "fail" | "not_covered";

/**
 * The Error Checker's result (2026-11-11): each check passes when no line in its area is flagged,
 * fails on a high finding, and asks for a check on a medium one. "All match" only when every check
 * passes.
 */
export function errorCheck(placement: Placement): {
  checks: { area: string; label: string; status: CheckStatus; issues: ComparisonRow[] }[];
  allMatch: boolean;
  failed: number;
  toCheck: number;
} {
  const quoteRows = placement.rows.filter((r) => r.stage === "quotes");
  const checks = ERROR_CHECKS.map((check) => {
    const inArea = quoteRows.filter((r) => r.area === check.area);
    const issues = inArea.filter((r) => r.severity === "high" || r.severity === "medium");
    const status: CheckStatus = !inArea.length
      ? "not_covered"
      : issues.some((r) => r.severity === "high")
        ? "fail"
        : issues.length
          ? "check"
          : "pass";
    return { ...check, status, issues };
  });
  const failed = checks.filter((c) => c.status === "fail").length;
  const toCheck = checks.filter((c) => c.status === "check").length;
  return { checks, allMatch: failed === 0 && toCheck === 0, failed, toCheck };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The insurers whose position stands out on a line (2026-11-23, "hard to find the differences
 * between the quotes"), so the comparison grid can highlight their cells. The finding's first
 * sentence names them ("Victor excludes flood…", "Progeny's limit is half the others'"); when it says
 * "Only Intact covers…", the named insurer is the one that's right and the others stand out. Failing
 * that, the insurers that don't share the most common value. Nothing stands out when every quote is
 * the same, or on a line with no issue.
 */
export function differingInsurers(row: ComparisonRow, insurers: ComparisonInsurer[]): Set<string> {
  if (row.severity === "ok" || insurers.length < 2) return new Set();
  const firstSentence = row.finding.split(/(?<=\.)\s/)[0] ?? row.finding;
  // Longest names first, so "AXA XL" is matched before "AXA".
  let text = firstSentence;
  const named = new Set<string>();
  for (const insurer of [...insurers].sort((a, b) => b.name.length - a.name.length)) {
    const pattern = new RegExp(`\\b${escapeRegExp(insurer.name)}\\b`, "gi");
    if (pattern.test(text)) {
      named.add(insurer.id);
      text = text.replace(pattern, " ");
    }
  }
  if (named.size > 0 && named.size < insurers.length) {
    if (/^only\b/i.test(firstSentence.trim())) return new Set(insurers.filter((i) => !named.has(i.id)).map((i) => i.id));
    return named;
  }

  const norm = (v: string | undefined) => (v ?? "").trim().toLowerCase();
  const counts = new Map<string, number>();
  for (const insurer of insurers) counts.set(norm(row.values[insurer.id]), (counts.get(norm(row.values[insurer.id])) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const leaders = [...counts.entries()].filter(([, n]) => n === top);
  if (top === insurers.length || top < 2 || leaders.length > 1) return new Set();
  const majority = leaders[0][0];
  return new Set(insurers.filter((i) => norm(row.values[i.id]) !== majority).map((i) => i.id));
}

/** How many important lines (must resolve / check) each insurer stands out on, across every stage. */
export function differencesByInsurer(placement: Placement): Record<string, { high: number; medium: number }> {
  const result: Record<string, { high: number; medium: number }> = Object.fromEntries(
    placement.insurers.map((i) => [i.id, { high: 0, medium: 0 }]),
  );
  for (const row of placement.rows) {
    if (row.severity !== "high" && row.severity !== "medium") continue;
    for (const id of differingInsurers(row, placement.insurers)) result[id][row.severity] += 1;
  }
  return result;
}
