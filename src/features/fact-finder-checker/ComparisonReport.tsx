import { useState } from "react";
import { ChevronDown, CircleAlert, Download, Info, SearchX } from "lucide-react";
import type { FactFinderComparisonReport, FactFinderComparisonRow } from "@/api/types";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Menu } from "@/components/Overlay";
import { getErrorMessage } from "@/lib/errors";
import { Disclosure } from "@/components/Content";
import { SegmentedControl } from "@/components/Choice";
import { EmptyState } from "@/components/EmptyState";
import { StatusPill } from "@/components/StatusPill";
import { cx } from "@/lib/utils";
import { toneClasses, type Tone } from "@/lib/tone";
import {
  CATEGORY_LABEL,
  CATEGORY_TONE,
  DIFFERENCE_LABEL,
  CATEGORY_FILTERS,
  countOf,
  groupRows,
  oursSummaryParts,
  questionSetLabel,
  theirsSummaryParts,
  type CategoryFilter,
  type SummaryPart,
} from "@/features/fact-finder-checker/comparisonModel";

/**
 * Screen 4 (demo guide §6e): filter chips from `summary.rows`, the two summary lines, then our
 * question beside theirs, grouped by our section with new questions last. Filtered in the browser.
 * "Download" (2026-11-12) gives the whole report, whatever the filter, as a PDF (the print page,
 * `ComparisonReportPage`) or a Word document (`comparisonReportDocx`), like Ask the broker's.
 */
export function ComparisonReport({
  report,
  onDownloadPdf,
  onDownloadWord,
}: {
  report: FactFinderComparisonReport;
  onDownloadPdf: () => void;
  onDownloadWord: (report: FactFinderComparisonReport) => Promise<void>;
}) {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [wordPending, setWordPending] = useState(false);
  const [wordError, setWordError] = useState<string | null>(null);
  const { summary, comparison } = report;
  const rows =
    filter === "all" ? report.rows : report.rows.filter((row) => row.category === filter);
  const groups = groupRows(rows);
  const unverified = comparison.unverified_questions ?? [];

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-title-3 font-semibold text-label">Comparison report</h2>
            {report.question_set ? (
              <p className="text-footnote text-label-secondary">
                Compared with {questionSetLabel(report.question_set)} · run {comparison.run_number}
              </p>
            ) : null}
          </div>
          <Menu
            trigger={
              <Button size="sm" variant="secondary" loading={wordPending}>
                {!wordPending && <Download aria-hidden />} Download <ChevronDown aria-hidden />
              </Button>
            }
            items={[
              { key: "pdf", label: "PDF", onSelect: onDownloadPdf },
              {
                key: "word",
                label: "Word document (.docx)",
                onSelect: () => {
                  setWordError(null);
                  setWordPending(true);
                  onDownloadWord(report)
                    .catch((err: unknown) =>
                      setWordError(getErrorMessage(err, "Could not create the Word document.")),
                    )
                    .finally(() => setWordPending(false));
                },
              },
            ]}
          />
        </div>
        {wordError ? <Alert tone="danger">{wordError}</Alert> : null}
        <div className="flex flex-col gap-1.5">
          <SegmentedControl
            label="Show"
            value={filter}
            onValueChange={setFilter}
            options={CATEGORY_FILTERS.map((key) => ({
              value: key,
              label: <FilterLabel category={key} count={countOf(summary?.rows, key)} />,
            }))}
          />
          <p className="text-footnote text-label-secondary">
            Tabs count pairings. One question can pair with several on the other side.
          </p>
        </div>
        {summary ? (
          // Each question counted once (2026-11-12 wording), unlike the pairings counted above.
          <dl className="grid gap-1 text-callout text-label sm:grid-cols-[auto_1fr] sm:gap-x-3">
            <dt className="font-semibold">Our template:</dt>
            <dd>
              <SummaryLine parts={oursSummaryParts(summary)} />
            </dd>
            <dt className="font-semibold">Uploaded Fact Finder:</dt>
            <dd>
              <SummaryLine parts={theirsSummaryParts(summary)} />
            </dd>
          </dl>
        ) : null}
      </Card>

      {unverified.length > 0 ? (
        <Disclosure
          icon={CircleAlert}
          hue="coral"
          summary={`${unverified.length} ${unverified.length === 1 ? "question couldn't" : "questions couldn't"} be found word-for-word in the document and ${unverified.length === 1 ? "was" : "were"} left out`}
        >
          <ul className="flex flex-col gap-2 text-callout text-label">
            {unverified.map((question, index) => (
              <li key={index} className="flex gap-2">
                {question.ref ? (
                  <span className="shrink-0 font-semibold">{question.ref}</span>
                ) : null}
                <span className="min-w-0 flex-1">{question.wording}</span>
                {question.page ? (
                  <span className="shrink-0 text-label-secondary">p{question.page}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}

      <div
        role="table"
        aria-label="Question comparison"
        className="overflow-hidden rounded-card border border-card-edge bg-bg-elevated shadow-card"
      >
        <div
          role="row"
          className="hidden border-b border-separator px-4 py-2.5 text-footnote font-semibold text-label md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem] md:gap-4"
        >
          <span role="columnheader">Template question</span>
          <span role="columnheader">Uploaded question</span>
          <span role="columnheader">Result</span>
        </div>
        {groups.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No questions in this view"
            description="Choose another filter above."
          />
        ) : (
          groups.map((group, index) => (
            <div key={`${group.heading}-${index}`} role="rowgroup">
              <div
                role="row"
                className="border-t border-separator bg-bg-elevated px-4 pb-1.5 pt-4 text-caption font-semibold uppercase tracking-[0.06em] text-label-secondary first:border-t-0"
              >
                <span role="rowheader">{group.heading}</span>
              </div>
              {group.rows.map((row) => (
                <ComparisonRow key={row.id} row={row} />
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** Colour per result (2026-11-12): the filter's dots and counts and the summary's numbers. */
const FILTER_TONE: Record<CategoryFilter, Tone> = {
  all: "accent",
  matched: "green",
  different: "orange",
  new: "indigo",
  missing: "red",
};

/** A filter option: a coloured dot, the label, and the count as a tinted badge (grey when 0). */
function FilterLabel({ category, count }: { category: CategoryFilter; count: number }) {
  const tone = toneClasses[FILTER_TONE[category]];
  return (
    <>
      {category !== "all" ? <span aria-hidden className={cx("size-2 rounded-full", tone.fill)} /> : null}
      {CATEGORY_LABEL[category]}
      <span
        className={cx(
          "min-w-6 rounded-full px-1.5 py-px text-center text-caption font-semibold tabular",
          count === 0 ? "bg-fill text-label-secondary" : cx(tone.tint, tone.text),
        )}
      >
        {count}
      </span>
    </>
  );
}

/** A summary line with each number bold and coloured by the result it counts (grey when 0). */
function SummaryLine({ parts }: { parts: SummaryPart[] | null }) {
  if (!parts) return null;
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <span
            key={index}
            className={cx(
              "font-semibold tabular",
              part.n === 0 ? "text-label-secondary" : toneClasses[FILTER_TONE[part.category]].text,
            )}
          >
            {part.n}
          </span>
        ),
      )}
    </>
  );
}

function ComparisonRow({ row }: { row: FactFinderComparisonRow }) {
  return (
    <div
      role="row"
      className="flex flex-col gap-3 border-t border-separator px-4 py-3 first:border-t-0"
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem] md:gap-4">
        <div role="cell" className="min-w-0">
          <ColumnLabel>Template question</ColumnLabel>
          {row.ours ? (
            <QuestionText code={row.ours.code} wording={row.ours.wording ?? ""} />
          ) : (
            <EmptySide />
          )}
        </div>
        <div role="cell" className="min-w-0">
          <ColumnLabel>Uploaded question</ColumnLabel>
          {row.theirs ? (
            <QuestionText
              code={row.theirs.ref}
              wording={row.theirs.wording}
              page={row.theirs.page}
            />
          ) : (
            <EmptySide />
          )}
        </div>
        <div role="cell" className="flex flex-wrap items-start gap-1.5 md:flex-col">
          <StatusPill status={row.category} tone={CATEGORY_TONE[row.category]} />
          {row.low_confidence ? (
            <span
              title="Low confidence: check this pairing"
              className="inline-flex items-center rounded-full px-2 py-0.5 text-caption font-semibold text-orange-text ring-1 ring-inset ring-orange/55"
            >
              Check
            </span>
          ) : null}
        </div>
      </div>
      {row.difference_types.length > 0 || row.difference_note ? (
        <div className="flex flex-col gap-1.5 rounded-control border border-separator px-3 py-2">
          {row.difference_types.length > 0 ? (
            <ul aria-label="What differs" className="flex flex-wrap gap-1.5">
              {row.difference_types.map((type) => (
                <li
                  key={type}
                  className="rounded-full bg-tint-orange px-2 py-0.5 text-caption font-medium text-orange-text"
                >
                  {DIFFERENCE_LABEL[type] ?? type}
                </li>
              ))}
            </ul>
          ) : null}
          {row.difference_note ? (
            <p className="flex gap-1.5 text-footnote text-label">
              <Info
                className="mt-0.5 size-3.5 shrink-0 text-label-secondary"
                strokeWidth={1.75}
                aria-hidden
              />
              {row.difference_note}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ColumnLabel({ children }: { children: string }) {
  return (
    <p className="mb-0.5 text-caption font-semibold text-label-secondary md:hidden">{children}</p>
  );
}

function QuestionText({
  code,
  wording,
  page,
}: {
  code: string | null;
  wording: string;
  page?: number | null;
}) {
  return (
    <p className="flex gap-2 text-body text-label">
      {code ? <span className="w-10 shrink-0 font-semibold tabular">{code}</span> : null}
      <span className="min-w-0 flex-1">{wording}</span>
      {page ? <span className="shrink-0 text-footnote text-label-secondary">p{page}</span> : null}
    </p>
  );
}

function EmptySide() {
  return (
    <p className={cx("text-body text-label-tertiary")} aria-label="No matching question">
      —
    </p>
  );
}
