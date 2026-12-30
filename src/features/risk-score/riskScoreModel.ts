import type { FactFinderQuestion, QuestionScoring, RiskQuestionOutcome, RiskScoreRecord, ScoreBand } from "@/api/types";
import { describeOption, describeRange } from "@/lib/templateScoring";

export const RISK_SCORING_PATH = "/risk-scoring";

export const BAND_PILL: Record<ScoreBand["tone"] | "none", string> = {
  low: "border-emerald-200 bg-emerald-50 text-emerald-700",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  high: "border-rose-200 bg-rose-50 text-rose-700",
  none: "border-slate-200 bg-slate-100 text-slate-600",
};

export const BAND_DOT: Record<ScoreBand["tone"] | "none", string> = {
  low: "bg-emerald-500",
  medium: "bg-amber-500",
  high: "bg-rose-500",
  none: "bg-slate-400",
};

export const OUTCOME: Record<RiskQuestionOutcome, { label: string; pill: string }> = {
  expected: { label: "As expected", pill: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  points: { label: "Scores points", pill: "border-amber-200 bg-amber-50 text-amber-800" },
  unanswered: { label: "Not answered", pill: "border-rose-200 bg-rose-50 text-rose-700" },
  not_scored: { label: "Not scored", pill: "border-slate-200 bg-slate-50 text-slate-500" },
};

export function statusOf(record: RiskScoreRecord): { label: string; dot: string } {
  switch (record.status) {
    case "reading":
      return { label: "Reading the fact finder…", dot: "bg-sky-500" };
    case "approved":
      return { label: "Approved", dot: "bg-emerald-500" };
    default:
      return record.result?.counts.unanswered
        ? { label: `${record.result.counts.unanswered} not answered`, dot: "bg-amber-500" }
        : { label: "Ready to approve", dot: "bg-slate-400" };
  }
}

export function sourceLabel(record: RiskScoreRecord): string {
  if (record.source.kind === "fact_finder") return "From Fact Finder Autofill";
  return record.source.documents[0]?.name ?? "Uploaded fact finder";
}

/** Each answer and its points, for "How it scores": "No 0 · Yes 30 · Not answered 30". */
export function scoringRules(question: FactFinderQuestion, scoring: QuestionScoring): { label: string; points: number }[] {
  const rules =
    scoring.ranges.length && ["number", "currency", "date"].includes(question.type)
      ? scoring.ranges.map((r) => ({ label: describeRange(question, r), points: r.points }))
      : scoring.options.map((o) => ({ label: describeOption(question, o.answer), points: o.points }));
  if (question.type !== "yes_no") rules.push({ label: "Anything else", points: scoring.other_points });
  rules.push({ label: "Not answered", points: scoring.unanswered_points });
  return rules;
}
