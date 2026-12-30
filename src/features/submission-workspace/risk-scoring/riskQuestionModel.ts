import type {
  FactFinderQuestion,
  RiskQuestionResult,
  RiskScoreAnswer,
  RiskScoreRecord,
  ScoreBand,
} from "@/api/types";

/*
 * Display rules for the placement desk's Risk Scoring step (2026-11-19), laid out like the live
 * platform's Risk Scoring screen (summary with gauge and thresholds, Questions table by section)
 * but driven by Cover Compass Go's template scoring (`lib/templateScoring.ts`). Pure.
 */

/** One question as the step lists it: its number in the template, section, answer and result. */
export interface QuestionRow {
  /** "Q1", "Q2"… in template order, so a question can be referred to in conversation. */
  code: string;
  sectionKey: string;
  question: FactFinderQuestion;
  answer: RiskScoreAnswer | undefined;
  result: RiskQuestionResult;
}

const NOT_SCORED: RiskQuestionResult = { points: 0, max_points: 0, outcome: "not_scored", matched: null };

export function questionRows(record: RiskScoreRecord): QuestionRow[] {
  let n = 0;
  return record.sections.flatMap((section) =>
    section.questions.map((question) => {
      n += 1;
      return {
        code: `Q${n}`,
        sectionKey: section.key,
        question,
        answer: record.answers[question.id],
        result: record.result?.questions[question.id] ?? NOT_SCORED,
      };
    }),
  );
}

export type QuestionFilter = "unanswered" | "points" | "expected" | "all";

const TONE = {
  accent: { dot: "bg-accent", active: "bg-tint-accent text-accent-text ring-accent/60" },
  orange: { dot: "bg-orange", active: "bg-tint-orange text-orange-text ring-orange/60" },
  indigo: { dot: "bg-indigo", active: "bg-tint-indigo text-indigo-text ring-indigo/60" },
  green: { dot: "bg-green", active: "bg-tint-green text-green-text ring-green/60" },
};

/** The Questions tab's chips, as on the live platform: what's still open first, All last. */
export const QUESTION_FILTERS: {
  key: QuestionFilter;
  label: string;
  dot: string;
  active: string;
  matches: (row: QuestionRow) => boolean;
}[] = [
  { key: "unanswered", label: "Still to answer", ...TONE.indigo, matches: (r) => r.result.outcome === "unanswered" },
  { key: "points", label: "Scores points", ...TONE.orange, matches: (r) => r.result.outcome === "points" },
  { key: "expected", label: "As expected", ...TONE.green, matches: (r) => r.result.outcome === "expected" },
  { key: "all", label: "All", ...TONE.accent, matches: () => true },
];

export const EMPTY_FILTER_MESSAGE: Record<QuestionFilter, string> = {
  unanswered: "Every scored question is answered.",
  points: "No answer scores points.",
  expected: "No answer is as expected yet.",
  all: "This template has no questions.",
};

/**
 * The status on each row. Only what needs a look (scores points, not answered) is a chip
 * (2026-11-24): with a chip on every row, the few answers adding points were lost among them.
 */
export const OUTCOME_META: Record<RiskQuestionResult["outcome"], { label: string; badge: string }> = {
  unanswered: { label: "Not answered", badge: "px-2 ring-1 bg-bg-elevated text-label-secondary ring-separator" },
  points: { label: "Scores points", badge: "px-2 ring-1 bg-tint-orange text-orange-text ring-orange/55" },
  expected: { label: "As expected", badge: "text-green-text" },
  not_scored: { label: "Not scored", badge: "text-label-tertiary" },
};

/** "3/8"; "Not scored yet" while a scored question is blank; "–" when it carries no points. */
export function pointsText(row: QuestionRow): string {
  if (row.result.max_points === 0) return "–";
  if (row.result.outcome === "unanswered") return "Not scored yet";
  return `${row.result.points}/${row.result.max_points}`;
}

export function pointsHint(row: QuestionRow): string | undefined {
  if (row.result.max_points === 0) return "This question carries no points";
  if (row.result.outcome === "unanswered")
    return `Not answered yet: counted at ${row.result.points} of up to ${row.result.max_points} points`;
  return undefined;
}

export function pointsTextClass(row: QuestionRow): string {
  if (row.result.max_points === 0 || row.result.outcome === "unanswered") return "text-label-tertiary";
  if (row.result.points === 0) return "text-green-text";
  return row.result.points >= row.result.max_points ? "text-red-text" : "text-orange-text";
}

/** Colours for a band, by its tone: the gauge, the band pill and the thresholds list. */
export function bandColours(tone: ScoreBand["tone"] | undefined) {
  switch (tone) {
    case "low":
      return {
        box: "border-green/30 bg-tint-green",
        text: "text-green-text",
        tint: "bg-tint-green",
        edge: "border-green",
        halo: "ring-green/25",
        strong: "bg-green/20",
        fill: "bg-green",
        stroke: "stroke-green",
        track: "stroke-green/15",
      };
    case "medium":
      return {
        box: "border-orange/40 bg-tint-orange",
        text: "text-orange-text",
        tint: "bg-tint-orange",
        edge: "border-orange",
        halo: "ring-orange/25",
        strong: "bg-orange/20",
        fill: "bg-orange",
        stroke: "stroke-orange",
        track: "stroke-orange/15",
      };
    case "high":
      return {
        box: "border-red/40 bg-tint-red",
        text: "text-red-text",
        tint: "bg-tint-red",
        edge: "border-red",
        halo: "ring-red/25",
        strong: "bg-red/20",
        fill: "bg-red",
        stroke: "stroke-red",
        track: "stroke-red/15",
      };
    default:
      return {
        box: "border-separator bg-fill",
        text: "text-label-secondary",
        tint: "bg-fill",
        edge: "border-separator",
        halo: "ring-separator",
        strong: "bg-fill",
        fill: "bg-label-tertiary",
        stroke: "stroke-label-tertiary",
        track: "stroke-fill",
      };
  }
}

/**
 * "Top things to resolve": the scored questions still unanswered (they count at their "not
 * answered" points) and the answers scoring the most points, most points first, at most seven.
 */
export function topToResolve(rows: QuestionRow[]): QuestionRow[] {
  return rows
    .filter((r) => r.result.outcome === "unanswered" || r.result.outcome === "points")
    .filter((r) => r.result.points > 0)
    .sort((a, b) => b.result.points - a.result.points)
    .slice(0, 7);
}
