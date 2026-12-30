import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { SectionHeading } from "@/components/report/SectionHeading";
import { ReportCoverPage } from "@/components/report/ReportCoverPage";
import { buildStructuredSummarySections } from "@/features/submission-workspace/report/StructuredSummarySections";
import { condenseShortReportMarkdown } from "@/features/submission-workspace/report/shortReportMarkdown";
import { humanizeStatus } from "@/lib/utils";
import type { Report } from "@/api/types";

/**
 * Read-only, print-friendly rendering of a full Report — the one place "preview before
 * approve," "preview before publish," and "view published report" all render from, so their
 * layouts can't drift apart (see CLAUDE.md §6/§13). Visual design (letterhead cover,
 * section/table/callout styling) is modelled on the reference VRI Determination Report PDF — see
 * CLAUDE.md §13 for what is and isn't backed by real data. The fact-finder compliance checklist
 * and itemised pricing breakdown ARE rendered here (`StructuredSummarySections` →
 * `structured_summary.fact_finder_checklist`/`.pricing`) but are LLM output following a fixed rule
 * set, not a validated compliance-template lookup or rating engine — see the footer note below and
 * CLAUDE.md §13's caveat.
 *
 * Renders `structured_summary` (via `StructuredSummarySections`) as the primary — and normally
 * only — content: bespoke cards/tables matching the reference report's styling, reflecting the
 * *original* AI analysis behind `created_from_ai_review_id`. The Markdown `sections[]` (`summary`/
 * `compliance_assessment`/`recommendations`) restate the exact same underlying data as prose —
 * confirmed against a real report's raw section content, not just its rendered PDF — so they are
 * no longer rendered here once a structured card exists to show it, to stop the same figures
 * appearing twice in one document. `sections[]` remains the only underwriter-editable/approvable
 * content (`SectionEditor` edits these, never `structured_summary`) — that editing surface is
 * unaffected by this; this component only controls the read-only preview/view rendering. If
 * `structured_summary` is null/empty (no cards to show), the Markdown `sections[]` are rendered
 * as a fallback so the report is never blank.
 *
 * `mode: "short"` renders the same report with `StructuredSummarySections` condensed down to
 * only the findings/checklist items that still need underwriter attention (see that component's
 * doc comment) — nothing here recalculates or re-derives anything, it only hides rows that were
 * already satisfactory. `sections[]` (the underwriter-editable/approvable Markdown) is passed
 * through `condenseShortReportMarkdown` for the same reason: the `compliance_assessment` section
 * re-renders the exact same fact-finder checklist/risk-findings data as Markdown prose (confirmed
 * against a real report's raw section content, not just its rendered PDF), using the same
 * ✅/❌/⚠/🔴 status vocabulary — safe to filter the same way. It's a targeted, pattern-based
 * no-op on any section that doesn't contain those two specific shapes, never a rewrite of prose
 * it doesn't recognise.
 */
export function ReportDocument({
  report,
  mode = "full",
  productLine,
}: {
  report: Report;
  submissionNotes?: string | null;
  mode?: "full" | "short";
  productLine?: string | null;
}) {
  const sortedSections = [...report.sections].sort((a, b) => a.display_order - b.display_order);
  const structuredSections = buildStructuredSummarySections(report.structured_summary, mode);

  return (
    <article className="report-document mx-auto max-w-4xl overflow-hidden rounded-lg bg-white text-slate-900 shadow-sm print:max-w-none print:rounded-none print:shadow-none">
      <ReportCoverPage report={report} summary={report.structured_summary} productLine={productLine} />

      {mode === "short" && (
        <div className="border-l-4 border-indigo-500 bg-indigo-50 px-8 py-3 text-sm text-indigo-900 sm:px-10 print:hidden">
          <strong className="font-semibold">Short Report:</strong> only findings and checklist
          items that still need attention are shown below. Nothing has been
          recalculated — see the Full Report for everything, including items already satisfactory.
        </div>
      )}

      <div className="space-y-8 px-8 py-8 sm:px-10">
        {structuredSections.length > 0 ? (
          structuredSections.map((section, index) => (
            <section key={section.title} className="report-section">
              <SectionHeading number={index + 1} title={section.title} />
              {section.content}
            </section>
          ))
        ) : sortedSections.length === 0 ? (
          <p className="text-sm text-slate-500">This report has no sections yet.</p>
        ) : (
          sortedSections.map((section, index) => (
            <section key={section.id} className="report-section">
              <SectionHeading number={index + 1} title={humanizeStatus(section.section_type)} />
              <MarkdownRenderer
                content={mode === "short" ? condenseShortReportMarkdown(section.content) : section.content}
              />
            </section>
          ))
        )}
      </div>

      {/* <footer className="grid grid-cols-1 gap-6 border-t border-slate-200 bg-white px-8 py-6 text-xs text-slate-500 sm:grid-cols-3 sm:px-10">
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
            Report status
          </p>
          <p className="font-mono">
            Version {report.current_version_number}
            {isPublished && report.published_version_number != null
              ? ` (published v${report.published_version_number})`
              : ""}
          </p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
            Processing
          </p>
          <p className="font-mono">
            Provider: {humanizeStatus(report.ai_provider_used)}
            <br />
            Analysis: {report.created_from_ai_review_id.slice(0, 8)}
          </p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
            Important note
          </p>
          <p>
            Generated by automated analysis and reviewed by the placement desk before{" "}
            {isPublished ? "publication" : "approval"}. Figures reflect only what the analysis
            extracted from the uploaded documents — the fact-finder checklist and pricing
            breakdown above are LLM estimates against a fixed rule set, not a validated
            compliance-template lookup or rating/pricing engine decision.
          </p>
        </div>
      </footer> */}
    </article>
  );
}
