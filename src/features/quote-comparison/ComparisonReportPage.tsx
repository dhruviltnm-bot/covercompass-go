import { useMyAccess } from "@/auth/useAccess";
import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ERROR_PROMPTS } from "@/lib/errorChecker";
import type { FindingSeverity, Placement } from "@/api/types";
import { usePlacement } from "@/features/quote-comparison/usePlacements";
import { QUOTE_COMPARISON_PATH, SEVERITY_LABEL, STAGES, countBy, errorCheck, insurerNames, keyDifferences } from "@/features/quote-comparison/placementModel";

const CHECK_TEXT = { pass: "Matches", check: "Check", fail: "Doesn't match", not_covered: "Not in the quotes" } as const;

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  high: "text-rose-700",
  medium: "text-amber-800",
  low: "text-slate-700",
  ok: "text-slate-700",
};

const TH = "border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-left text-xs font-semibold text-slate-900";
const TD = "border border-slate-300 px-2.5 py-1.5 align-top text-xs text-slate-800";

function Heading({ children, size = "lg" }: { children: string; size?: "lg" | "md" }) {
  return <h2 className={cn("print-keep-with-next mb-2 mt-7 font-bold text-slate-900", size === "lg" ? "text-lg" : "text-base")}>{children}</h2>;
}

/**
 * `/quote-comparison/:placementId/report` (2026-11-17): the comparison report as a printable page,
 * so the broker can save it as a PDF from the browser's print dialog (the original Cover Compass
 * offered PDF as well as Word). Same content and order as the Word report
 * (`comparisonReportDocx.ts`), from the same `placementModel.ts` helpers. `?print=1` opens the
 * print dialog straight away.
 */
export default function ComparisonReportPage() {
  const { placementId } = useParams<{ placementId: string }>();
  const [params] = useSearchParams();
  const query = usePlacement(placementId);
  const placement = query.data;

  const printed = useRef(false);
  useEffect(() => {
    if (!placement || placement.stage === "reading" || printed.current || params.get("print") !== "1") return;
    printed.current = true;
    const title = document.title;
    document.title = `Quote comparison - ${placement.client_name}`;
    const restore = () => {
      document.title = title;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    // Let the page lay out (and fonts load) before the dialog opens.
    window.setTimeout(() => window.print(), 400);
  }, [placement, params]);

  return (
    <div className="min-h-dvh bg-slate-100 print:bg-white">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 print:hidden">
        <Link
          to={placementId ? `${QUOTE_COMPARISON_PATH}/${placementId}` : QUOTE_COMPARISON_PATH}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to the comparison
        </Link>
        <span className="flex items-center gap-3">
          <span className="hidden text-xs text-slate-500 sm:inline">Choose "Save as PDF" as the printer.</span>
          <Button leadingIcon={<Printer aria-hidden />} onClick={() => window.print()} disabled={!placement || placement.stage === "reading"}>
            Print or save as PDF
          </Button>
        </span>
      </div>

      <div className="mx-auto w-full max-w-[210mm] px-4 py-6 print:max-w-none print:p-0">
        {query.isLoading && <Spinner label="Loading the comparison…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the comparison.")}</Alert>}
        {placement?.stage === "reading" && <Alert tone="info">The quotes are still being read. The report is ready once they have been.</Alert>}
        {placement && placement.stage !== "reading" && <ReportDocument placement={placement} />}
      </div>
    </div>
  );
}

function ReportDocument({ placement }: { placement: Placement }) {
  // The brokerage's own logo heads its client report (2026-11-18).
  const me = useMyAccess().data;
  const insurers = placement.insurers;
  const key = keyDifferences(placement);
  const counts = countBy(placement);
  const check = errorCheck(placement);

  return (
    <article className="report-document bg-white p-8 font-sans text-sm text-slate-800 shadow-sm print:px-0.5 print:py-0 print:shadow-none">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-xs font-bold tracking-wide text-slate-500">QUOTE COMPARISON REPORT</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{placement.client_name}</h1>
        </div>
        {me?.firm_logo && (
          <img
            src={me.firm_logo}
            alt={me.firm_name ? `${me.firm_name} logo` : "Logo"}
            className="max-h-16 max-w-[200px] shrink-0 object-contain"
          />
        )}
      </div>
      <p className="mt-2 text-sm text-slate-500">
        {placement.class_of_business} · {insurerNames(placement)} · renews {formatDate(placement.renewal_date)}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {placement.signed_off_at ? `Signed off by ${placement.signed_off_by} on ${formatDate(placement.signed_off_at)}` : `Draft, ${formatDate(new Date().toISOString())}`}
      </p>

      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr>
            <th className={TH}>Insurer</th>
            <th className={TH}>Premium</th>
            <th className={TH}>Documents read</th>
          </tr>
        </thead>
        <tbody>
          {insurers.map((i) => (
            <tr key={i.id}>
              <td className={cn(TD, "font-semibold")}>{i.name}</td>
              <td className={TD}>{i.premium ?? "Not stated"}</td>
              <td className={TD}>{i.documents.join(", ") || "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Heading>Summary</Heading>
      <p>
        {counts.high} difference{counts.high === 1 ? "" : "s"} to resolve before presenting terms, {counts.medium} to check, {counts.low} minor. The key
        differences are listed first; the full detail by stage follows.
      </p>

      <Heading>Error Checker</Heading>
      <p className={cn("mb-2 font-semibold", check.allMatch ? "text-emerald-800" : check.failed ? "text-rose-700" : "text-amber-800")}>
        {check.allMatch
          ? "All quotes match."
          : `The quotes don't all match: ${check.failed} check${check.failed === 1 ? "" : "s"} failed, ${check.toCheck} to check.`}
      </p>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={TH}>Check</th>
            <th className={TH}>Result</th>
            <th className={TH}>Detail</th>
          </tr>
        </thead>
        <tbody>
          {check.checks.map((c) => (
            <tr key={c.label}>
              <td className={cn(TD, "font-semibold")}>{c.label}</td>
              <td className={cn(TD, c.status === "fail" ? "text-rose-700" : c.status === "check" ? "text-amber-800" : undefined)}>{CHECK_TEXT[c.status]}</td>
              <td className={TD}>{c.issues.map((i) => i.finding).join(" ") || (c.status === "pass" ? "Matches on every quote." : "Not shown on the quotes.")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="print-keep-with-next mb-1 mt-4 text-sm font-semibold text-slate-900">Broker prompts</h3>
      <ul className="flex flex-col gap-1">
        {ERROR_PROMPTS.map((prompt) => {
          const record = placement.prompts_confirmed[prompt.id];
          return (
            <li key={prompt.id} className="print-avoid-break text-sm">
              {record ? "☑" : "☐"} {prompt.text}{" "}
              <span className={cn("text-xs", record ? "text-slate-500" : "text-rose-700")}>
                {record ? `Confirmed by ${record.by}, ${formatDateTime(record.at)}` : "Not confirmed"}
              </span>
            </li>
          );
        })}
      </ul>

      <Heading>Key differences</Heading>
      {key.length === 0 ? (
        <p>No important differences between the quotes.</p>
      ) : (
        <div className="flex flex-col gap-5">
          {key.map((row) => {
            const stage = STAGES.find((s) => s.key === row.stage);
            return (
              <section key={row.id} className="print-avoid-break">
                <p className="text-[11px]">
                  <span className={cn("font-bold", SEVERITY_TEXT[row.severity])}>{SEVERITY_LABEL[row.severity].toUpperCase()}</span>{" "}
                  <span className="text-slate-500">
                    Stage {stage?.number} · {row.area}
                  </span>
                </p>
                <p className="font-semibold text-slate-900">{row.item}</p>
                <p className="mb-1.5 text-sm">{row.finding}</p>
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      {insurers.map((i) => (
                        <th key={i.id} className={TH}>
                          {i.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {insurers.map((i) => (
                        <td key={i.id} className={TD}>
                          {row.values[i.id] ?? "Not stated"}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
                {row.suggestion && <p className="mt-1.5 text-xs italic">Suggestion: {row.suggestion}</p>}
              </section>
            );
          })}
        </div>
      )}

      <Heading>Full detail</Heading>
      {STAGES.map((stage) => {
        const rows = placement.rows.filter((r) => r.stage === stage.key);
        if (!rows.length) return null;
        return (
          <section key={stage.key}>
            <Heading size="md">{`Stage ${stage.number}: ${stage.label}`}</Heading>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={TH}>Item</th>
                  {insurers.map((i) => (
                    <th key={i.id} className={TH}>
                      {i.name}
                    </th>
                  ))}
                  <th className={TH}>Finding</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className={cn(TD, "font-semibold")}>
                      {row.area}: {row.item}
                    </td>
                    {insurers.map((i) => (
                      <td key={i.id} className={TD}>
                        {row.values[i.id] ?? "Not stated"}
                      </td>
                    ))}
                    <td className={cn(TD, SEVERITY_TEXT[row.severity])}>
                      {SEVERITY_LABEL[row.severity]}. {row.finding}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}

      <Heading>Audit record</Heading>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={TH}>When</th>
            <th className={TH}>Who</th>
            <th className={TH}>What</th>
          </tr>
        </thead>
        <tbody>
          {placement.audit.map((entry, i) => (
            <tr key={i}>
              <td className={cn(TD, "whitespace-nowrap")}>{formatDateTime(entry.at)}</td>
              <td className={TD}>{entry.by}</td>
              <td className={TD}>{entry.detail ? `${entry.action}: ${entry.detail}` : entry.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-6 text-[11px] text-slate-400">Created with Cover Compass Go.</p>
    </article>
  );
}
