import { useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import type { FactFinderComparisonRow } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { BackLink } from "@/components/layout/BackLink";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { StatusPill } from "@/components/StatusPill";
import { SectionHeading } from "@/components/report/SectionHeading";
import { usePrintFileName } from "@/hooks/usePrintFileName";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  FACT_FINDER_CHECKER_PATH,
  brokerLabel,
  comparisonFileName,
  countOf,
  groupRows,
  oursSummary,
  questionSetLabel,
  rowDifference,
  theirsSummary,
} from "@/features/fact-finder-checker/comparisonModel";
import { useComparison, useComparisonReport } from "@/features/fact-finder-checker/useComparisons";

/** Result colours on paper — the report palette, never the app's status tokens (CLAUDE.md §6). */
const RESULT_CLASS: Record<FactFinderComparisonRow["category"], string> = {
  matched: "text-emerald-700",
  different: "text-amber-700",
  new: "text-indigo-700",
  missing: "text-red-700",
};

/**
 * `/fact-finder-checker/:comparisonId/report` — the comparison report as a printable PDF
 * (2026-11-12). Every row of the latest run, whatever filter was on screen: our question beside
 * theirs, grouped by our section with new questions last, then the result, any "check" mark, and
 * the tags and note. Same browser-print approach as `BrokerQuestionsPage`; the Word version is
 * `comparisonReportDocx`. Internal roles only (route guard, router.tsx).
 */
export default function FactFinderCheckReportPage() {
  const { comparisonId = "" } = useParams<{ comparisonId: string }>();
  const navigate = useNavigate();
  const comparisonQuery = useComparison(comparisonId);
  const reportQuery = useComparisonReport(comparisonQuery.data);
  const report = reportQuery.data;
  const ready = Boolean(report && report.rows.length > 0);

  usePrintFileName(ready && report ? comparisonFileName(report.comparison) : null);

  const hasPrintedRef = useRef(false);
  useEffect(() => {
    if (!ready || hasPrintedRef.current) return;
    hasPrintedRef.current = true;
    window.print();
  }, [ready]);

  const backToComparison = () => navigate(`${FACT_FINDER_CHECKER_PATH}/${comparisonId}`);
  const error = comparisonQuery.error ?? reportQuery.error;
  const noReport = comparisonQuery.data && comparisonQuery.data.run_number === 0;

  if (error || noReport || !report || report.rows.length === 0) {
    return (
      <AppShell title="Comparison report">
        <div className="space-y-4">
          <BackLink label="Back to comparison" onClick={backToComparison} />
          {error ? (
            <Alert tone="danger">{getErrorMessage(error, "Could not load the comparison report.")}</Alert>
          ) : noReport ? (
            <Alert tone="info">This comparison hasn't been run yet, so there's no report to download.</Alert>
          ) : !report ? (
            <Spinner label="Loading the comparison report…" />
          ) : (
            <Alert tone="info">The comparison report has no questions in it.</Alert>
          )}
        </div>
      </AppShell>
    );
  }

  const { comparison } = report;
  const summary = report.summary ?? comparison.summary;
  const groups = groupRows(report.rows);
  const unverified = comparison.unverified_questions ?? [];
  const broker = brokerLabel(comparison);
  let sectionNumber = 0;

  return (
    <AppShell title="Comparison report">
      <div className="mb-6 flex flex-col gap-4 print:hidden">
        <BackLink label="Back to comparison" onClick={backToComparison} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <StatusPill status={null} tone="waiting" label="Fact Finder comparison" />
          <Button onClick={() => window.print()} leadingIcon={<Printer aria-hidden />} className="self-start sm:self-auto">
            Print / save as PDF
          </Button>
        </div>
      </div>

      <article className="report-document mx-auto max-w-5xl overflow-hidden rounded-xl bg-white text-slate-900 shadow-card print:max-w-none print:rounded-none print:shadow-none">
        <div className="bg-gradient-to-br from-report-navy-800 to-report-navy-900 px-8 py-10 text-white sm:px-10">
          <span className="inline-block rounded-full bg-report-gold-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-report-navy-900">
            Fact Finder comparison
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight">{comparison.insured_company_name}</h1>
          <p className="mt-2 text-sm text-report-navy-100">
            Every question in the uploaded Fact Finder compared with your fact finder template.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/20 pt-5 sm:grid-cols-4">
            <CoverFact label="Company number" value={comparison.insured_company_number || "—"} />
            <CoverFact label="Broker" value={broker || "—"} />
            <CoverFact
              label="Compared with"
              value={report.question_set ? questionSetLabel(report.question_set) : "—"}
            />
            <CoverFact
              label="Compared on"
              value={comparison.completed_at ? formatDate(comparison.completed_at) : "—"}
            />
          </dl>
        </div>

        <div className="space-y-10 px-8 py-8 sm:px-10">
          <section className="break-inside-avoid">
            <SectionHeading number={++sectionNumber} title="Summary" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["matched", "different", "new", "missing"] as const).map((key) => (
                <div key={key} className="rounded-lg border border-slate-200 px-4 py-3">
                  <p className={`text-2xl font-bold tabular-nums ${RESULT_CLASS[key]}`}>
                    {countOf(summary?.rows, key)}
                  </p>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{CATEGORY_LABEL[key]}</p>
                </div>
              ))}
            </div>
            {summary ? (
              <dl className="mt-4 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-3">
                <dt className="font-semibold text-report-navy-800">Our template:</dt>
                <dd>{oursSummary(summary)}</dd>
                <dt className="font-semibold text-report-navy-800">Uploaded Fact Finder:</dt>
                <dd>{theirsSummary(summary)}</dd>
              </dl>
            ) : null}
          </section>

          {unverified.length > 0 ? (
            <section className="break-inside-avoid">
              <SectionHeading
                number={++sectionNumber}
                title="Left out"
                description={`${unverified.length} ${unverified.length === 1 ? "question couldn't" : "questions couldn't"} be found word-for-word in the document and ${unverified.length === 1 ? "was" : "were"} left out of the comparison.`}
              />
              <ul className="space-y-2 text-sm">
                {unverified.map((question, index) => (
                  <li key={index} className="flex gap-3">
                    <span className="w-12 shrink-0 font-semibold text-report-navy-800">{question.ref || "—"}</span>
                    <span className="flex-1">{question.wording}</span>
                    {question.page ? <span className="shrink-0 text-slate-400">p{question.page}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groups.map((group, index) => (
            <section key={`${group.heading}-${index}`}>
              <SectionHeading number={++sectionNumber} title={group.heading} />
              <table className="w-full table-fixed border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-report-navy-800 text-left text-xs font-bold uppercase tracking-wider text-report-navy-800">
                    <th className="w-[40%] py-2 pr-3">Template question</th>
                    <th className="w-[40%] py-2 pr-3">Uploaded question</th>
                    <th className="py-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <PrintRow key={row.id} row={row} />
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      </article>
    </AppShell>
  );
}

function PrintRow({ row }: { row: FactFinderComparisonRow }) {
  const difference = rowDifference(row);
  return (
    <tr className="break-inside-avoid border-b border-slate-200 align-top">
      <td className="py-2.5 pr-3">
        {row.ours ? (
          <>
            <span className="mr-1.5 font-semibold text-report-navy-800">{row.ours.code}</span>
            {row.ours.wording}
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="py-2.5 pr-3">
        {row.theirs ? (
          <>
            {row.theirs.ref ? <span className="mr-1.5 font-semibold text-report-navy-800">{row.theirs.ref}</span> : null}
            {row.theirs.wording}
            {row.theirs.page ? <span className="ml-1.5 text-xs text-slate-400">p{row.theirs.page}</span> : null}
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="py-2.5">
        <span className={`font-semibold ${RESULT_CLASS[row.category]}`}>{CATEGORY_LABEL[row.category]}</span>
        {row.low_confidence ? (
          <span className="ml-1.5 rounded-full border border-amber-500 px-1.5 text-[10px] font-semibold uppercase text-amber-700">
            Check
          </span>
        ) : null}
        {difference ? (
          <div className="mt-1 space-y-0.5 text-xs text-slate-600">
            {difference.tags.length > 0 ? (
              <p>
                <span className="font-semibold">{difference.label}:</span> {difference.tags.join(", ")}
              </p>
            ) : null}
            {difference.note ? <p>{difference.note}</p> : null}
          </div>
        ) : null}
      </td>
    </tr>
  );
}

function CoverFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-report-navy-300">{label}</dt>
      <dd className="mt-1 text-sm font-bold">{value}</dd>
    </div>
  );
}
