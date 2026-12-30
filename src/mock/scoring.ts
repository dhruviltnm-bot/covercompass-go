/**
 * Risk Scoring demo data (2026-11-12): example expected answers and penalty points for the shared
 * question library (`factFinders.ts`), and example score bands. **Every number here is made up for
 * the mock-up**; brokers will send their own and edit them in Settings. Nothing here comes from any
 * other scoring system.
 */
import type { FactFinderTemplateSection, QuestionScoring, ScoreBand, ScoreOption, ScoreRange } from "@/api/types";

const yesNo = (expected: "yes" | "no", wrongPoints: number, unanswered = wrongPoints): QuestionScoring => ({
  expected: expected === "no" ? "No" : "Yes",
  options: [
    { answer: "yes", points: expected === "yes" ? 0 : wrongPoints },
    { answer: "no", points: expected === "no" ? 0 : wrongPoints },
  ],
  ranges: [],
  other_points: wrongPoints,
  unanswered_points: unanswered,
});

const ranges = (expected: string, list: ScoreRange[], unanswered: number): QuestionScoring => ({
  expected,
  options: [],
  ranges: list,
  other_points: unanswered,
  unanswered_points: unanswered,
});

const keywords = (expected: string, list: ScoreOption[], other: number, unanswered: number): QuestionScoring => ({
  expected,
  options: list,
  ranges: [],
  other_points: other,
  unanswered_points: unanswered,
});

const r = (min: number | null, max: number | null, points: number): ScoreRange => ({ min, max, points });
const k = (answer: string, points: number): ScoreOption => ({ answer, points });

/** Question id (the shared library's) → its example scoring. Questions not listed aren't scored. */
export const DEFAULT_SCORING: Record<string, QuestionScoring> = {
  established: ranges("Trading 5 years or more", [r(null, 2, 40), r(2, 5, 20), r(5, null, 0)], 40),
  legal_status: keywords("Limited company or PLC", [k("ltd", 0), k("limited", 0), k("plc", 0), k("partnership", 5), k("sole trader", 10)], 10, 10),
  turnover: ranges("£250k to under £25m", [r(null, 250_000, 15), r(250_000, 25_000_000, 0), r(25_000_000, null, 10)], 15),
  employees: ranges("Under 100 staff", [r(null, 100, 0), r(100, 250, 10), r(250, null, 20)], 15),
  us_sales: yesNo("no", 30),
  construction: keywords("Brick or stone", [k("timber", 30), k("composite", 25), k("brick", 0), k("stone", 0), k("metal", 10)], 15, 30),
  security: keywords("Monitored intruder alarm", [k("none", 40), k("monitored", 0), k("alarm", 10), k("cctv", 15)], 20, 40),
  fire_protection: keywords("Sprinklers or an automatic fire alarm", [k("sprinkler", 0), k("automatic", 0), k("alarm", 5), k("none", 30)], 15, 20),
  pl_limit: ranges("£5m or more", [r(null, 2_000_000, 20), r(2_000_000, 5_000_000, 5), r(5_000_000, null, 0)], 20),
  el_limit: ranges("£10m or more", [r(null, 10_000_000, 30), r(10_000_000, null, 0)], 30),
  claims_5yrs: yesNo("no", 25),
  declined: yesNo("no", 50),
  convictions: yesNo("no", 60),
  bankruptcy: yesNo("no", 60),
  hazardous: yesNo("no", 30),
  vehicle_count: ranges("Up to 25 vehicles", [r(null, 11, 0), r(11, 26, 10), r(26, null, 20)], 20),
  young_drivers: yesNo("no", 25),
  goods_carried: keywords("General goods", [k("hazardous", 40), k("chemical", 40), k("alcohol", 30), k("electronics", 30), k("general", 0)], 10, 20),
};

export const DEFAULT_BANDS: ScoreBand[] = [
  { key: "low", label: "Low risk", max: 60, tone: "low", action: "Good to approach your usual markets." },
  { key: "medium", label: "Medium risk", max: 150, tone: "medium", action: "Check the points scored before approaching insurers." },
  { key: "high", label: "High risk", max: null, tone: "high", action: "Approach specialist markets, or improve the risk first." },
];

/** A template's sections with the example scoring added to each question it covers. */
export function withDefaultScoring(sections: FactFinderTemplateSection[]): FactFinderTemplateSection[] {
  return sections.map((s) => ({
    ...s,
    questions: s.questions.map((q) => ({ ...q, scoring: DEFAULT_SCORING[q.id] ?? null })),
  }));
}
