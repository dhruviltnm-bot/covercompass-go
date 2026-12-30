import type { FactFinder, FactFinderAnswer, FactFinderQuestion } from "@/api/types";
import { formatDate } from "@/lib/utils";

/** The section's name in the sidebar, page titles and copy. Change it here. */
export const FEATURE_NAME = "Fact Finder Autofill";
export const FACT_FINDER_PATH = "/fact-finder-autofill";

/** Below this, a value read from the documents is shown as "To check". */
export const CHECK_BELOW = 0.75;

export type AnswerState = "missing" | "check" | "filled";

export function answerState(answer: FactFinderAnswer | undefined): AnswerState {
  if (!answer || answer.value === null || answer.value === "") return "missing";
  if (answer.source === "ai" && !answer.confirmed && (answer.confidence ?? 0) < CHECK_BELOW) return "check";
  return "filled";
}

export interface Progress {
  total: number;
  filled: number;
  check: number;
  missing: number;
  missingRequired: number;
  /** Filled and checked, as a fraction (0 to 1). */
  done: number;
}

export function progressOf(factFinder: FactFinder): Progress {
  const questions = factFinder.sections.flatMap((s) => s.questions);
  let filled = 0;
  let check = 0;
  let missing = 0;
  let missingRequired = 0;
  for (const question of questions) {
    const state = answerState(factFinder.answers[question.id]);
    if (state === "filled") filled += 1;
    else if (state === "check") check += 1;
    else {
      missing += 1;
      if (question.required) missingRequired += 1;
    }
  }
  return { total: questions.length, filled, check, missing, missingRequired, done: questions.length ? filled / questions.length : 0 };
}

/** An answer as it reads in the form and the Word document. */
export function displayValue(question: FactFinderQuestion, value: string | null): string {
  if (value === null || value === "") return "";
  switch (question.type) {
    case "yes_no":
      return value === "yes" ? "Yes" : value === "no" ? "No" : value;
    case "currency": {
      const n = Number(value.replace(/[£,\s]/g, ""));
      return Number.isFinite(n) ? `£${n.toLocaleString("en-GB")}` : value;
    }
    case "number": {
      const n = Number(value.replace(/,/g, ""));
      return Number.isFinite(n) ? n.toLocaleString("en-GB") : value;
    }
    case "date":
      return /^\d{4}-\d{2}-\d{2}/.test(value) ? formatDate(value) : value;
    default:
      return value;
  }
}

/** The missing questions as a short message for the client. */
export function missingQuestionsText(factFinder: FactFinder): string {
  const missing = factFinder.sections.flatMap((s) =>
    s.questions.filter((q) => answerState(factFinder.answers[q.id]) === "missing").map((q) => q.label),
  );
  if (!missing.length) return "";
  return [
    `To complete your ${factFinder.template_name.toLowerCase()} we need a few more details:`,
    "",
    ...missing.map((label, i) => `${i + 1}. ${label}`),
  ].join("\n");
}

export const STATUS_LABEL: Record<FactFinder["status"], string> = {
  reading: "Reading documents",
  in_review: "Checking",
  finalised: "Finalised",
};
