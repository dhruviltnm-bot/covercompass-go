import { Fragment, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, FileText, Pencil, Plus, Search, X } from "lucide-react";
import type { RiskScoreRecord } from "@/api/types";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { controlClasses, FIELD_HEIGHT } from "@/components/fieldStyles";
import { getErrorMessage } from "@/lib/errors";
import { cx } from "@/lib/utils";
import { displayValue } from "@/features/fact-finder-autofill/factFinderModel";
import { scoringRules } from "@/features/risk-score/riskScoreModel";
import { useUpdateRiskAnswer } from "@/features/risk-score/useRiskScores";
import {
  EMPTY_FILTER_MESSAGE,
  OUTCOME_META,
  QUESTION_FILTERS,
  pointsHint,
  pointsText,
  pointsTextClass,
  type QuestionFilter,
  type QuestionRow,
} from "@/features/submission-workspace/risk-scoring/riskQuestionModel";

/** Desktop columns shared by the header and every row: number, question, answer, points, status, chevron. */
const ROW_GRID = "gap-x-3 px-3 md:grid-cols-[3.5rem_minmax(0,2fr)_minmax(0,1.4fr)_6.5rem_8rem_1rem]";

/**
 * The Questions tab (2026-11-19), laid out like the live platform's: coloured status chips, a section
 * list down the left from `xl` (a dropdown below that), search, then one table with a heading row
 * per section. A row opens to show how the question scores, where the answer came from, and the box
 * to enter or change it (the score updates straight away). Locked once the score is approved.
 */
export function RiskQuestionsPanel({
  record,
  rows,
  locked,
  focus,
}: {
  record: RiskScoreRecord;
  rows: QuestionRow[];
  locked: boolean;
  /** A question to open and scroll to (from "Top things to resolve"); `n` changes on every request. */
  focus: { code: string; n: number } | null;
}) {
  const [filter, setFilter] = useState<QuestionFilter>(() =>
    rows.some((r) => r.result.outcome === "unanswered") ? "unanswered" : "all",
  );
  const [sectionKey, setSectionKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!focus) return;
    setFilter("all");
    setSectionKey(null);
    setSearch("");
    setExpanded(focus.code);
    requestAnimationFrame(() =>
      document.getElementById(`risk-question-${focus.code}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }, [focus]);

  const query = search.trim().toLowerCase();
  const matchesSearch = (r: QuestionRow) =>
    !query ||
    r.code.toLowerCase() === query ||
    r.question.label.toLowerCase().includes(query) ||
    displayValue(r.question, r.answer?.value ?? null).toLowerCase().includes(query);

  const counts = useMemo(
    () =>
      Object.fromEntries(QUESTION_FILTERS.map((f) => [f.key, rows.filter(f.matches).length])) as Record<QuestionFilter, number>,
    [rows],
  );
  const activeFilter = QUESTION_FILTERS.find((f) => f.key === filter) ?? QUESTION_FILTERS[3];
  const filtered = rows.filter((r) => activeFilter.matches(r) && matchesSearch(r));
  const sectionOptions = record.sections.map((s) => ({
    key: s.key,
    label: s.label,
    count: filtered.filter((r) => r.sectionKey === s.key).length,
  }));
  const shown = record.sections
    .filter((s) => !sectionKey || s.key === sectionKey)
    .map((s) => ({ key: s.key, label: s.label, rows: filtered.filter((r) => r.sectionKey === s.key) }))
    .filter((s) => s.rows.length > 0);

  const chooseSection = (key: string | null) => {
    setSectionKey(key);
    setExpanded(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div role="group" aria-label="Show questions" className="flex flex-wrap items-center gap-1.5">
          {QUESTION_FILTERS.map((f) => {
            const active = f.key === filter;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(f.key);
                  // A new filter starts from all sections, so a chip never opens onto an empty list.
                  setSectionKey(null);
                  setExpanded(null);
                }}
                className={cx(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-subheadline font-medium ring-1 ring-inset transition-colors",
                  active ? cx(f.active, "ring-2") : "bg-bg-elevated text-label ring-separator hover:bg-fill/60",
                )}
              >
                <span aria-hidden className={cx("size-2 rounded-full", f.dot)} />
                {f.label}
                <span className="font-semibold tabular-nums">{counts[f.key]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Select
            label="Section"
            hideLabel
            containerClassName="w-full sm:w-56 xl:hidden"
            value={sectionKey ?? ""}
            onChange={(e) => chooseSection(e.target.value || null)}
            options={[
              { value: "", label: `All sections (${filtered.length})` },
              ...sectionOptions.map((o) => ({ value: o.key, label: `${o.label} (${o.count})` })),
            ]}
          />
          <label className="relative w-full min-w-[14rem] sm:w-72">
            <span className="sr-only">Search questions</span>
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-label-tertiary" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by question, number or answer"
              className={cx(controlClasses(false), FIELD_HEIGHT, "pl-10")}
            />
          </label>
        </div>
      </div>

      <div className="xl:grid xl:grid-cols-[13.5rem_minmax(0,1fr)] xl:items-start xl:gap-5">
        <nav aria-label="Sections" className="sticky top-20 hidden flex-col gap-0.5 border-r border-separator pr-3 xl:flex">
          <p className="mb-1.5 px-2.5 text-caption font-semibold uppercase tracking-[0.08em] text-label-tertiary">Sections</p>
          {sectionOptions.map((o) => (
            <SectionNavItem key={o.key} label={o.label} count={o.count} current={sectionKey === o.key} onClick={() => chooseSection(o.key)} />
          ))}
          <div aria-hidden className="mx-2.5 my-1 h-px bg-separator" />
          <SectionNavItem label="All sections" count={filtered.length} current={sectionKey === null} onClick={() => chooseSection(null)} />
        </nav>

        {shown.length === 0 ? (
          <div className="rounded-control border border-dashed border-control-border px-4 py-8 text-center text-body text-label-secondary">
            {query ? "No questions match your search." : EMPTY_FILTER_MESSAGE[filter]}
          </div>
        ) : (
          <ul className="min-w-0 divide-y divide-separator overflow-hidden rounded-control border border-separator">
            <li
              aria-hidden
              className={cx(
                ROW_GRID,
                "hidden bg-bg-elevated py-2.5 text-caption font-semibold uppercase tracking-[0.06em] text-label-tertiary md:grid",
              )}
            >
              <span>No.</span>
              <span>Question</span>
              <span>Answer</span>
              <span className="text-right">Points</span>
              <span>Status</span>
              <span />
            </li>
            {shown.map((section) => (
              <Fragment key={section.key}>
                {shown.length > 1 && (
                  <li className="px-3 pb-1.5 pt-4 text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">
                    <h4>{section.label}</h4>
                  </li>
                )}
                {section.rows.map((row) => (
                  <QuestionRowItem
                    key={row.code}
                    recordId={record.id}
                    enteredBy={record.submission_id ? "Entered on the desk" : "Entered by you"}
                    row={row}
                    locked={locked}
                    expanded={expanded === row.code}
                    onToggle={() => setExpanded((current) => (current === row.code ? null : row.code))}
                  />
                ))}
              </Fragment>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SectionNavItem({ label, count, current, onClick }: { label: string; count: number; current: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      className={cx(
        "flex min-h-9 w-full items-center justify-between gap-2 rounded-control px-2.5 text-left text-body transition-colors",
        current
          ? "bg-tint-accent font-semibold text-accent-text shadow-[inset_3px_0_0] shadow-accent"
          : cx("hover:bg-fill", count === 0 ? "text-label-tertiary" : "text-label"),
      )}
    >
      <span className="min-w-0">{label}</span>
      <span
        className={cx(
          "min-w-6 rounded-[6px] px-1.5 py-px text-center text-caption font-semibold tabular-nums",
          current ? "bg-accent/15 text-accent-text" : count === 0 ? "bg-fill/60 text-label-tertiary" : "bg-fill text-label-secondary",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function QuestionRowItem({
  recordId,
  enteredBy,
  row,
  locked,
  expanded,
  onToggle,
}: {
  recordId: string;
  /** How an answer typed on this screen is labelled: on the desk, or by the broker themselves. */
  enteredBy: string;
  row: QuestionRow;
  locked: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const value = row.answer?.value ?? "";
  const meta = OUTCOME_META[row.result.outcome];
  return (
    <li id={`risk-question-${row.code}`} className={cx("scroll-mt-24", expanded && "bg-tint-accent/30")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={cx(ROW_GRID, "grid w-full grid-cols-[3.5rem_1fr_auto] items-start gap-y-1 py-2.5 text-left hover:bg-fill/60 md:items-center")}
      >
        <span className="font-mono text-footnote text-label-secondary">{row.code}</span>
        <span className="min-w-0 text-body text-label">{row.question.label}</span>
        <span title={pointsHint(row)} className={cx("whitespace-nowrap text-right text-footnote font-semibold tabular-nums md:hidden", pointsTextClass(row))}>
          {pointsText(row)}
        </span>
        <span className={cx("col-start-2 text-body md:col-start-auto", value ? "font-medium text-label" : "text-label-tertiary")}>
          {value ? displayValue(row.question, value) : "Not answered yet"}
        </span>
        <span
          title={pointsHint(row)}
          className={cx("hidden whitespace-nowrap text-right text-footnote font-semibold tabular-nums md:block", pointsTextClass(row))}
        >
          {pointsText(row)}
        </span>
        <span className="col-start-2 flex items-center gap-1.5 md:col-start-auto">
          <span className={cx("inline-flex items-center rounded-full py-0.5 text-caption font-medium ring-inset", meta.badge)}>
            {meta.label}
          </span>
          {row.answer?.source === "broker" && (
            <span title={enteredBy} className="text-green-text">
              <Pencil className="size-3.5" aria-hidden />
              <span className="sr-only">{enteredBy}</span>
            </span>
          )}
        </span>
        <ChevronRight aria-hidden className={cx("hidden size-4 text-label-tertiary transition-transform md:block", expanded && "rotate-90")} />
      </button>
      {expanded && <QuestionDetail recordId={recordId} enteredBy={enteredBy} row={row} locked={locked} />}
    </li>
  );
}

function QuestionDetail({
  recordId,
  enteredBy,
  row,
  locked,
}: {
  recordId: string;
  enteredBy: string;
  row: QuestionRow;
  locked: boolean;
}) {
  const update = useUpdateRiskAnswer(recordId);
  const stored = row.answer?.value ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const { question, answer, result } = row;
  const scoring = question.scoring;

  const save = (value: string | null) =>
    update.mutate({ questionId: question.id, value: value?.trim() || null }, { onSuccess: () => setEditing(false) });

  const source =
    answer?.source === "broker"
      ? enteredBy
      : answer?.source === "fact_finder"
        ? "From Fact Finder Autofill"
        : answer?.source === "document"
          ? "Found in the documents"
          : null;

  return (
    <div className="space-y-3 px-3 pb-3 md:pl-[4.75rem]">
      <dl className="grid gap-x-6 gap-y-1.5 text-footnote sm:grid-cols-[auto_1fr]">
        {scoring ? (
          <>
            {scoring.expected && (
              <>
                <dt className="text-label-secondary">Expected answer</dt>
                <dd className="text-label">{scoring.expected}</dd>
              </>
            )}
            <dt className="pt-0.5 text-label-secondary">How it scores</dt>
            <dd className="text-label">
              <ScoringGuide row={row} />
            </dd>
          </>
        ) : (
          <>
            <dt className="text-label-secondary">How it scores</dt>
            <dd className="text-label">The template doesn&rsquo;t score this question.</dd>
          </>
        )}
        {source && (
          <>
            <dt className="text-label-secondary">Source</dt>
            <dd className="text-label">{source}</dd>
          </>
        )}
        {result.outcome === "unanswered" && (
          <>
            <dt className="text-label-secondary">Until answered</dt>
            <dd className="text-label">Counts at its &ldquo;not answered&rdquo; points ({result.points}).</dd>
          </>
        )}
      </dl>

      {answer?.evidence && (
        <div className="rounded-md border border-separator bg-bg-elevated px-3 py-2 text-footnote">
          <p className="flex items-center gap-1.5 font-medium text-label-secondary">
            <FileText aria-hidden className="size-3.5" />
            {answer.evidence.document_name}
            {answer.evidence.location && <span className="font-normal text-label-tertiary"> — {answer.evidence.location}</span>}
          </p>
          {answer.evidence.quote && (
            <p className="mt-1 border-l-2 border-accent/50 pl-2 italic text-label">&ldquo;{answer.evidence.quote}&rdquo;</p>
          )}
        </div>
      )}

      {!locked && !editing && (
        <div className="flex flex-wrap gap-1.5">
          {stored ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <Pencil aria-hidden /> Edit
              </Button>
              <Button size="sm" variant="destructive-plain" disabled={update.isPending} onClick={() => save(null)}>
                <X aria-hidden /> Clear answer
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setEditing(true)}>
              <Plus aria-hidden /> Enter answer
            </Button>
          )}
        </div>
      )}

      {editing && (
        <div className="flex flex-col gap-2 rounded-control border border-separator bg-bg-elevated p-3 sm:max-w-md">
          <span className="text-footnote font-medium text-label">{stored ? "Change the answer" : "Enter the answer"}</span>
          {question.type === "yes_no" ? (
            <select value={draft} onChange={(e) => setDraft(e.target.value)} className={cx(controlClasses(false), "h-9")} autoFocus>
              <option value="">Not answered</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          ) : (
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save(draft)}
              type={question.type === "date" ? "date" : "text"}
              inputMode={question.type === "number" || question.type === "currency" ? "decimal" : undefined}
              placeholder={question.type === "currency" ? "e.g. 2500000" : "Type the client's answer"}
              className={cx(controlClasses(false), "h-9")}
              autoFocus
            />
          )}
          <div className="flex gap-2">
            <Button size="sm" loading={update.isPending} onClick={() => save(draft)}>
              Save
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setDraft(stored);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {update.isError && <Alert tone="danger">{getErrorMessage(update.error, "Could not save the answer.")}</Alert>}
    </div>
  );
}

/** One chip per answer with its points, fewest first, coloured by points; the matching one is marked. */
function ScoringGuide({ row }: { row: QuestionRow }) {
  const scoring = row.question.scoring;
  if (!scoring) return null;
  const rules = scoringRules(row.question, scoring);
  const best = Math.min(...rules.map((r) => r.points));
  const worst = Math.max(...rules.map((r) => r.points));
  const tone = (points: number) =>
    points === best
      ? { chip: "bg-bg-elevated ring-separator", points: "text-green-text" }
      : points === worst
        ? { chip: "bg-tint-red ring-red/35", points: "text-red-text" }
        : { chip: "bg-tint-orange ring-orange/40", points: "text-orange-text" };
  return (
    <ul className="flex flex-wrap gap-1.5">
      {[...rules]
        .sort((a, b) => a.points - b.points)
        .map((rule) => {
          const current = row.result.matched === rule.label;
          return (
            <li
              key={rule.label}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label ring-inset",
                tone(rule.points).chip,
                current ? "font-semibold ring-2 ring-accent" : "ring-1",
              )}
            >
              {current && <Check aria-hidden className="size-3.5 text-accent-text" />}
              <span>{rule.label}</span>
              <span className={cx("font-semibold tabular-nums", tone(rule.points).points)}>
                {rule.points} {rule.points === 1 ? "pt" : "pts"}
              </span>
              {current && <span className="sr-only">(current answer)</span>}
            </li>
          );
        })}
    </ul>
  );
}
