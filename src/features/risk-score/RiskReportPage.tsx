import { useNavigate, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import type { RiskScoreRecord } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { BackLink } from "@/components/layout/BackLink";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import { fileDate, printFileName, usePrintFileName } from "@/hooks/usePrintFileName";
import { displayValue } from "@/features/fact-finder-autofill/factFinderModel";
import { useRiskScore } from "@/features/risk-score/useRiskScores";
import { BAND_PILL, OUTCOME, RISK_SCORING_PATH } from "@/features/risk-score/riskScoreModel";

/**
 * The Risk Report (2026-11-17, project owner): produced from a risk score, the client's fact finder
 * scored against the broker's own template. Separate from the VRI Report, which comes from the fleet
 * rating engine. Printable: the browser's Print saves it as a PDF named after the client.
 */
export default function RiskReportPage() {
  const { riskScoreId } = useParams<{ riskScoreId: string }>();
  const navigate = useNavigate();
  const query = useRiskScore(riskScoreId);
  const record = query.data;
  usePrintFileName(record ? printFileName(record.client_name, "Risk Report", fileDate(record.updated_at)) : null);

  const back = record?.submission_id ? `/submissions/${record.submission_id}` : `${RISK_SCORING_PATH}/${riskScoreId}`;

  return (
    <AppShell title="Risk Report">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3 print:hidden">
          <BackLink label={record?.submission_id ? "Back to the submission" : "Back to the risk score"} onClick={() => navigate(back)} />
          {record?.result && (
            <Button variant="secondary" leadingIcon={<Printer aria-hidden />} onClick={() => window.print()}>
              Print or save as PDF
            </Button>
          )}
        </div>
        {query.isLoading && (
          <div className="flex justify-center py-16">
            <Spinner label="Loading the Risk Report…" />
          </div>
        )}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Couldn't load this risk score.")}</Alert>}
        {record && !record.result && <Alert tone="info">The fact finder is still being read. The Risk Report appears once it's scored.</Alert>}
        {record?.result && <RiskReport record={record} />}
      </div>
    </AppShell>
  );
}

function RiskReport({ record }: { record: RiskScoreRecord }) {
  const result = record.result!;
  const band = result.band;
  const unanswered = record.sections.flatMap((s) => s.questions.filter((q) => result.questions[q.id]?.outcome === "unanswered"));
  return (
    <article className="flex flex-col gap-6 rounded-card border border-separator bg-white p-6 md:p-10 print:border-0 print:p-0">
      <header className="flex flex-col gap-4 border-b border-separator pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-caption uppercase tracking-wide text-label-secondary">Risk Report</p>
          <h1 className="text-title-1 font-semibold text-label">{record.client_name}</h1>
          <p className="mt-1 text-body text-label-secondary">
            Scored against {record.template_name} · {formatDate(record.updated_at)}
            {record.approved_by && ` · Approved by ${record.approved_by}`}
          </p>
        </div>
        <BrandLogo compact />
      </header>

      <section className="flex flex-wrap items-center gap-6">
        <div>
          <p className="text-caption uppercase tracking-wide text-label-secondary">Risk score</p>
          <p className="font-mono text-large-title font-semibold text-label">
            {result.total}
            <span className="text-body font-normal text-label-secondary"> / {result.max_total} points</span>
          </p>
          <p className="text-footnote text-label-secondary">Penalty points: 0 is best.</p>
        </div>
        {band && (
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={cn("w-fit rounded-full px-3 py-1 text-footnote font-semibold", BAND_PILL[band.tone])}>{band.label}</span>
            <p className="text-body text-label">{band.action}</p>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-headline font-semibold text-label">Points by section</h2>
        <table className="w-full text-left text-body">
          <tbody className="divide-y divide-separator">
            {result.sections.map((s) => (
              <tr key={s.key}>
                <td className="py-2 text-label">{s.label}</td>
                <td className="py-2 text-right font-mono text-label">
                  {s.points} <span className="text-label-secondary">/ {s.max_points}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {unanswered.length > 0 && (
        <section className="rounded-control border border-separator p-4">
          <h2 className="text-headline font-semibold text-label">Still to answer ({unanswered.length})</h2>
          <p className="mb-2 text-footnote text-label-secondary">Counted at their &ldquo;not answered&rdquo; points until the client answers them.</p>
          <ul className="list-disc pl-5 text-body text-label">
            {unanswered.map((q) => (
              <li key={q.id}>{q.label}</li>
            ))}
          </ul>
        </section>
      )}

      {record.sections.map((section) => (
        <section key={section.key} className="break-inside-avoid-page">
          <h2 className="mb-2 text-headline font-semibold text-label">{section.label}</h2>
          <table className="w-full text-left text-footnote">
            <thead className="text-label-secondary">
              <tr className="border-b border-separator">
                <th className="py-2 pr-3 font-medium">Question</th>
                <th className="py-2 pr-3 font-medium">Answer</th>
                <th className="py-2 pr-3 font-medium">Outcome</th>
                <th className="py-2 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator">
              {section.questions.map((q) => {
                const r = result.questions[q.id];
                const answer = record.answers[q.id]?.value;
                return (
                  <tr key={q.id} className="align-top">
                    <td className="py-2 pr-3 text-label">{q.label}</td>
                    <td className="py-2 pr-3 text-label">{answer ? displayValue(q, answer) : "—"}</td>
                    <td className="py-2 pr-3">
                      {r && <span className={cn("rounded-full px-2 py-0.5 text-caption font-medium", OUTCOME[r.outcome].pill)}>{OUTCOME[r.outcome].label}</span>}
                    </td>
                    <td className="py-2 text-right font-mono text-label">{r && r.outcome !== "not_scored" ? r.points : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}

      <footer className="border-t border-separator pt-4 text-caption text-label-secondary">
        Scored against the broker&rsquo;s own fact finder template. The points and bands in this demo are made-up examples.
      </footer>
    </article>
  );
}
