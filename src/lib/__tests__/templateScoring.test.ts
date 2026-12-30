import { describe, expect, it } from "vitest";
import {
  bandFor,
  bandMin,
  describeOption,
  describeRange,
  inRange,
  maxPoints,
  numericValue,
  scoreAnswers,
  scoreQuestion,
} from "@/lib/templateScoring";
import type { FactFinderQuestion, RiskScoreAnswer, ScoreBand } from "@/api/types";

const answer = (value: string | null): RiskScoreAnswer => ({
  value,
  source: "broker",
  evidence: null,
  updated_at: "2026-12-01T00:00:00Z",
});

const BANDS: ScoreBand[] = [
  { key: "low", label: "Low risk", max: 10, tone: "low", action: "Proceed" },
  { key: "medium", label: "Medium risk", max: 25, tone: "medium", action: "Review" },
  { key: "high", label: "High risk", max: null, tone: "high", action: "Refer" },
];

describe("templateScoring", () => {
  it("parses currency, shorthand, and date values", () => {
    expect(numericValue({ type: "currency" }, "£2,500")).toBe(2500);
    expect(numericValue({ type: "currency" }, "£1.5m")).toBe(1_500_000);
    expect(numericValue({ type: "number" }, "25k")).toBe(25_000);
    expect(numericValue({ type: "number" }, "not a number")).toBeNull();

    const now = Date.UTC(2026, 0, 1);
    const years = numericValue({ type: "date" }, "2021", now);
    expect(years).not.toBeNull();
    expect(years!).toBeGreaterThan(4.9);
    expect(years!).toBeLessThan(5.1);
  });

  it("checks half-open numeric ranges and formats descriptions", () => {
    expect(inRange({ min: null, max: 5, points: 10 }, 4.9)).toBe(true);
    expect(inRange({ min: null, max: 5, points: 10 }, 5)).toBe(false);
    expect(inRange({ min: 5, max: 10, points: 0 }, 5)).toBe(true);
    expect(inRange({ min: 10, max: null, points: 0 }, 20)).toBe(true);

    expect(describeRange({ type: "currency" }, { min: null, max: 2_000_000, points: 5 })).toBe(
      "Under £2m",
    );
    expect(describeRange({ type: "date" }, { min: 5, max: null, points: 0 })).toBe(
      "5 years or more",
    );
    expect(describeOption({ type: "yes_no" }, "yes")).toBe("Yes");
    expect(describeOption({ type: "text" }, "claims")).toBe("Mentions “claims”");
  });

  it("scores yes/no, range, keyword, unanswered, and unscored questions", () => {
    const yesNoQ: FactFinderQuestion = {
      id: "q1",
      label: "Any CCJs?",
      type: "yes_no",
      required: true,
      scoring: {
        expected: "No",
        options: [
          { answer: "no", points: 0 },
          { answer: "yes", points: 15 },
        ],
        ranges: [],
        other_points: 10,
        unanswered_points: 15,
      },
    };
    const rangeQ: FactFinderQuestion = {
      id: "q2",
      label: "Turnover",
      type: "currency",
      required: true,
      scoring: {
        expected: "£1m or more",
        options: [],
        ranges: [
          { min: null, max: 1_000_000, points: 10 },
          { min: 1_000_000, max: null, points: 0 },
        ],
        other_points: 10,
        unanswered_points: 10,
      },
    };
    const textQ: FactFinderQuestion = {
      id: "q3",
      label: "Security",
      type: "text",
      required: false,
      scoring: {
        expected: "CCTV",
        options: [{ answer: "cctv", points: 0 }],
        ranges: [],
        other_points: 5,
        unanswered_points: 8,
      },
    };
    const unscoredQ: FactFinderQuestion = {
      id: "q4",
      label: "Notes",
      type: "long_text",
      required: false,
      scoring: null,
    };

    expect(maxPoints(yesNoQ.scoring!)).toBe(15);
    expect(scoreQuestion(yesNoQ, answer("No"))).toMatchObject({
      points: 0,
      outcome: "expected",
      matched: "No",
    });
    expect(scoreQuestion(yesNoQ, answer("Yes"))).toMatchObject({
      points: 15,
      outcome: "points",
      matched: "Yes",
    });
    expect(scoreQuestion(yesNoQ, answer(null))).toMatchObject({
      points: 15,
      outcome: "unanswered",
      matched: "Not answered",
    });
    expect(scoreQuestion(rangeQ, answer("£500k"))).toMatchObject({
      points: 10,
      outcome: "points",
      matched: "Under £1m",
    });
    expect(scoreQuestion(textQ, answer("Full site CCTV installed"))).toMatchObject({
      points: 0,
      outcome: "expected",
      matched: "Mentions “cctv”",
    });
    expect(scoreQuestion(textQ, answer("Padlock only"))).toMatchObject({
      points: 5,
      outcome: "points",
      matched: "Anything else",
    });
    expect(scoreQuestion(unscoredQ, answer("Anything"))).toEqual({
      points: 0,
      max_points: 0,
      outcome: "not_scored",
      matched: null,
    });

    const summary = scoreAnswers(
      [{ key: "sec1", label: "General", questions: [yesNoQ, rangeQ, textQ, unscoredQ] }],
      BANDS,
      { q1: answer("No"), q2: answer("£500k"), q3: answer("   "), q4: answer("Notes") },
    );
    expect(summary.total).toBe(18);
    expect(summary.max_total).toBe(33);
    expect(summary.band?.key).toBe("medium");
    expect(summary.counts).toEqual({ expected: 1, points: 1, unanswered: 1, not_scored: 1 });
  });

  it("maps totals to bands and computes band minimums", () => {
    expect(bandFor(0, BANDS)?.key).toBe("low");
    expect(bandFor(10, BANDS)?.key).toBe("low");
    expect(bandFor(11, BANDS)?.key).toBe("medium");
    expect(bandFor(50, BANDS)?.key).toBe("high");
    expect(bandFor(10, [])).toBeNull();

    expect(bandMin(BANDS, 0)).toBe(0);
    expect(bandMin(BANDS, 1)).toBe(11);
    expect(bandMin(BANDS, 2)).toBe(26);
  });
});
