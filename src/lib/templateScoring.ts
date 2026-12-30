import type {
  FactFinderQuestion,
  FactFinderTemplateSection,
  QuestionScoring,
  RiskQuestionOutcome,
  RiskQuestionResult,
  RiskScoreAnswer,
  RiskScoreResult,
  ScoreBand,
  ScoreRange,
} from "@/api/types";

/**
 * Risk Scoring against the broker's own fact finder templates (2026-11-12). Pure functions: a
 * client's answers plus each template question's scoring give penalty points (0 is best). A blank
 * answer counts at the question's "not answered" points until the client answers it.
 */

const DAY = 24 * 60 * 60 * 1000;

/** The number an answer means for range scoring: the amount, or for a date the years since it. */
export function numericValue(question: Pick<FactFinderQuestion, "type">, value: string, now = Date.now()): number | null {
  if (question.type === "date") {
    const year = /^\d{4}$/.test(value.trim()) ? `${value.trim()}-01-01` : value;
    const time = new Date(year).getTime();
    return Number.isFinite(time) ? (now - time) / (365.25 * DAY) : null;
  }
  const n = Number(value.replace(/[£,\s]/g, "").replace(/m$/i, "e6").replace(/k$/i, "e3"));
  return Number.isFinite(n) ? n : null;
}

export function inRange(range: ScoreRange, n: number): boolean {
  return (range.min === null || n >= range.min) && (range.max === null || n < range.max);
}

export function maxPoints(scoring: QuestionScoring): number {
  return Math.max(
    scoring.unanswered_points,
    scoring.other_points,
    ...scoring.options.map((o) => o.points),
    ...scoring.ranges.map((r) => r.points),
  );
}

function amount(question: Pick<FactFinderQuestion, "type">, n: number): string {
  if (question.type === "currency") {
    if (n >= 1e6 && n % 1e5 === 0) return `£${n / 1e6}m`;
    if (n >= 1e3 && n % 1e3 === 0) return `£${n / 1e3}k`;
    return `£${n.toLocaleString("en-GB")}`;
  }
  return n.toLocaleString("en-GB");
}

/** A range in words: "Under £2m", "£2m to under £5m", "5 years or more". */
export function describeRange(question: Pick<FactFinderQuestion, "type">, range: ScoreRange): string {
  const unit = question.type === "date" ? " years" : "";
  if (range.min === null && range.max === null) return "Any value";
  if (range.min === null) return `Under ${amount(question, range.max as number)}${unit}`;
  if (range.max === null) return `${amount(question, range.min)}${unit} or more`;
  return `${amount(question, range.min)} to under ${amount(question, range.max)}${unit}`;
}

export function describeOption(question: Pick<FactFinderQuestion, "type">, answer: string): string {
  if (question.type === "yes_no") return answer === "yes" ? "Yes" : answer === "no" ? "No" : answer;
  return `Mentions “${answer}”`;
}

export function scoreQuestion(question: FactFinderQuestion, answer: RiskScoreAnswer | undefined, now = Date.now()): RiskQuestionResult {
  const scoring = question.scoring;
  if (!scoring) return { points: 0, max_points: 0, outcome: "not_scored", matched: null };
  const max = maxPoints(scoring);
  const value = answer?.value?.trim() ?? "";
  if (!value) return { points: scoring.unanswered_points, max_points: max, outcome: "unanswered", matched: "Not answered" };

  let points = scoring.other_points;
  let matched = "Anything else";
  if (question.type === "yes_no") {
    const option = scoring.options.find((o) => o.answer === value.toLowerCase());
    if (option) {
      points = option.points;
      matched = describeOption(question, option.answer);
    }
  } else if (scoring.ranges.length && ["number", "currency", "date"].includes(question.type)) {
    const n = numericValue(question, value, now);
    const range = n === null ? undefined : scoring.ranges.find((r) => inRange(r, n));
    if (range) {
      points = range.points;
      matched = describeRange(question, range);
    }
  } else {
    const text = value.toLowerCase();
    const option = scoring.options.find((o) => o.answer.trim() && text.includes(o.answer.trim().toLowerCase()));
    if (option) {
      points = option.points;
      matched = describeOption(question, option.answer);
    }
  }
  return { points, max_points: max, outcome: points === 0 ? "expected" : "points", matched };
}

export function bandFor(total: number, bands: ScoreBand[]): ScoreBand | null {
  return bands.find((b) => b.max === null || total <= b.max) ?? bands[bands.length - 1] ?? null;
}

/** Where each band starts: the band before's top plus one. */
export function bandMin(bands: ScoreBand[], index: number): number {
  return index === 0 ? 0 : (bands[index - 1].max ?? 0) + 1;
}

export function scoreAnswers(
  sections: FactFinderTemplateSection[],
  bands: ScoreBand[],
  answers: Record<string, RiskScoreAnswer>,
  now = Date.now(),
): RiskScoreResult {
  const counts: Record<RiskQuestionOutcome, number> = { expected: 0, points: 0, unanswered: 0, not_scored: 0 };
  const questions: Record<string, RiskQuestionResult> = {};
  let total = 0;
  let maxTotal = 0;
  const bySection = sections.map((section) => {
    let points = 0;
    let max = 0;
    for (const question of section.questions) {
      const result = scoreQuestion(question, answers[question.id], now);
      questions[question.id] = result;
      counts[result.outcome] += 1;
      points += result.points;
      max += result.max_points;
    }
    total += points;
    maxTotal += max;
    return { key: section.key, label: section.label, points, max_points: max };
  });
  return { total, max_total: maxTotal, band: bandFor(total, bands), counts, questions, sections: bySection };
}
