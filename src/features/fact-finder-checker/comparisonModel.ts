import type {
  FactFinderCategory,
  FactFinderComparison,
  FactFinderComparisonRow,
  FactFinderDifferenceType,
} from "@/api/types";
import type { StatusTone } from "@/components/StatusPill";
import { fileDate, printFileName } from "@/hooks/usePrintFileName";

/**
 * Presentation rules for the Fact Finder Checker's report (2026-11-20, from the live platform, demo
 * guide §6e). No business logic: the API decides every category.
 */

export type CategoryFilter = FactFinderCategory | "all";

export const CATEGORY_FILTERS: CategoryFilter[] = ["all", "matched", "different", "new", "missing"];

export const CATEGORY_LABEL: Record<CategoryFilter, string> = {
  all: "All",
  matched: "Matched",
  different: "Different",
  new: "New",
  missing: "Missing",
};

export const CATEGORY_TONE: Record<FactFinderCategory, StatusTone> = {
  matched: "success",
  different: "warning",
  new: "review",
  missing: "danger",
};

export const DIFFERENCE_LABEL: Record<FactFinderDifferenceType, string> = {
  scope: "Scope",
  time_period: "Time period",
  threshold: "Threshold",
  answer_format: "Answer format",
  detail_level: "Detail level",
  split_or_combined: "Split or combined",
};

export const NEW_SECTION_HEADING = "New in uploaded Fact Finder";

/**
 * The tags and note under a row, with the label they're shown under: "What differs" on a Different
 * row, "How it's asked" on any other (demo guide §6e, 2026-11-12: Matched rows can carry
 * answer-format, detail-level or combined-question tags, which describe how a question is asked,
 * not what it asks for). `null` when the row has neither. Shared by the PDF and Word downloads.
 */
export function rowDifference(
  row: FactFinderComparisonRow,
): { label: string; tags: string[]; note: string | null } | null {
  const tags = row.difference_types.map((type) => DIFFERENCE_LABEL[type] ?? type);
  const note = row.difference_note || null;
  if (tags.length === 0 && !note) return null;
  return { label: row.category === "different" ? "What differs" : "How it's asked", tags, note };
}

/** "Fact Finder comparison - Drury's Transport Limited - 2026-11-12", for the PDF and Word file. */
export function comparisonFileName(comparison: Pick<FactFinderComparison, "insured_company_name">): string {
  return printFileName("Fact Finder comparison", comparison.insured_company_name || "Fact Finder", fileDate());
}

/** `/fact-finder-checker/:id/report` — the printable comparison report (save as PDF). */
export function comparisonReportPath(comparisonId: string): string {
  return `${FACT_FINDER_CHECKER_PATH}/${comparisonId}/report`;
}

export interface RowGroup {
  heading: string;
  rows: FactFinderComparisonRow[];
}

/**
 * Groups rows by our section, keeping the backend's report order (our questions in question-set
 * order, then the new ones). A heading starts whenever the section changes, so a filtered list
 * still reads in order. Rows aren't de-duplicated: one question can pair with several.
 */
export function groupRows(rows: FactFinderComparisonRow[]): RowGroup[] {
  const groups: RowGroup[] = [];
  for (const row of rows) {
    const heading =
      row.category === "new"
        ? NEW_SECTION_HEADING
        : row.ours?.section_label || row.ours?.section || "Other questions";
    const last = groups[groups.length - 1];
    if (last && last.heading === heading) last.rows.push(row);
    else groups.push({ heading, rows: [row] });
  }
  return groups;
}

export function countOf(counts: Record<string, number> | undefined, key: string): number {
  return counts?.[key] ?? 0;
}

/**
 * The template it was checked against: its name, plus a version when there is one (live's question
 * set has one; Go's templates don't), without doubling a "v" the version already starts with.
 */
export function questionSetLabel(questionSet: { name: string; version: string }): string {
  const version = questionSet.version.trim();
  if (!version) return questionSet.name;
  return `${questionSet.name} ${/^v/i.test(version) ? version : `v${version}`}`;
}

/**
 * "Our" questions are the template's (Go, 2026-11-20). "109 of our 114 questions are asked in the uploaded Fact Finder · 2 ask for something different ·
 * 3 not asked" (project owner's wording, 2026-11-12). Each question counted once by its best
 * result: asked = matched + different, and asked + not asked = the total. Different rows ask for
 * something different (scope, time period, threshold), so not "asked differently": that's how
 * Matched rows' answer-format/detail-level tags read (demo guide §6e).
 */
export function oursSummary(summary: FactFinderComparison["summary"]): string | null {
  return summaryText(oursSummaryParts(summary));
}

/** "All 106 of its questions match our template · 0 new", or "98 of its 106 questions match our template · 8 new". */
export function theirsSummary(summary: FactFinderComparison["summary"]): string | null {
  return summaryText(theirsSummaryParts(summary));
}

/**
 * A summary line as text and numbers, so the screen can colour each number by the result it
 * counts (2026-11-12) while the PDF/Word downloads use the plain text (`summaryText`).
 */
export type SummaryPart = string | { n: number; category: FactFinderCategory };

export function oursSummaryParts(summary: FactFinderComparison["summary"]): SummaryPart[] | null {
  if (!summary) return null;
  const o = summary.ours;
  const total = countOf(o, "total");
  const different = countOf(o, "different");
  const asked = countOf(o, "matched") + different;
  const askedPart = { n: asked, category: "matched" as const };
  return [
    ...(asked === total ? ["All ", askedPart, " of our questions"] : [askedPart, ` of our ${total} questions`]),
    ` ${asked === 1 ? "is" : "are"} asked in the uploaded Fact Finder · `,
    { n: different, category: "different" },
    ` ${different === 1 ? "asks" : "ask"} for something different · `,
    { n: countOf(o, "missing"), category: "missing" },
    " not asked",
  ];
}

export function theirsSummaryParts(summary: FactFinderComparison["summary"]): SummaryPart[] | null {
  if (!summary) return null;
  const t = summary.theirs;
  const total = countOf(t, "total");
  const inOurSet = countOf(t, "matched") + countOf(t, "different");
  const inOurSetPart = { n: inOurSet, category: "matched" as const };
  return [
    ...(inOurSet === total
      ? ["All ", inOurSetPart, " of its questions"]
      : [inOurSetPart, ` of its ${total} questions`]),
    ` ${inOurSet === 1 ? "matches" : "match"} our template · `,
    { n: countOf(t, "new"), category: "new" },
    " new",
  ];
}

function summaryText(parts: SummaryPart[] | null): string | null {
  return parts ? parts.map((part) => (typeof part === "string" ? part : String(part.n))).join("") : null;
}

export const STATUS_LABEL: Record<FactFinderComparison["status"], string> = {
  draft: "Not compared yet",
  processing: "Comparing",
  completed: "Compared",
  failed: "Comparison failed",
};

export const STATUS_TONE: Record<FactFinderComparison["status"], StatusTone> = {
  draft: "neutral",
  processing: "progress",
  completed: "success",
  failed: "danger",
};

export function brokerLabel(
  comparison: Pick<FactFinderComparison, "broker_contact">,
): string | null {
  const broker = comparison.broker_contact;
  if (!broker) return null;
  return broker.company_name
    ? `${broker.company_name} (${broker.contact_name})`
    : broker.contact_name;
}

/** Accepted question list formats (demo guide §6e). `.doc`/`.xls` are left to the backend's own 400 message. */
export const QUESTION_LIST_ACCEPT = ".pdf,.docx,.xlsx,.csv";

/** Where the Fact Finder Checker lives, as on the live platform. */
export const FACT_FINDER_CHECKER_PATH = "/fact-finder-checker";
