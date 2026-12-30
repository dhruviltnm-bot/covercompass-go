import type { ReactNode } from "react";
import { formatCurrency, formatDateTime, formatPercent, toArray, vriReference } from "@/lib/utils";
import { ColumnBox, NextStepsGroup } from "@/features/submission-workspace/report/StructuredSummarySections";
import { SectionHeading } from "@/components/report/SectionHeading";
import { ReportCoverPage } from "@/components/report/ReportCoverPage";
import type { Report, StructuredSummaryRpvCategory } from "@/api/types";

// Static, submission-agnostic copy for a field the sample report shows that has no backing field
// anywhere in the API (no proposed cover period anywhere). The Broker row comes from the
// submission's `broker_name`/`brokerage_name` (mock API), "—" without them. "Prospective
// Insured" now has a real backing field (`structured_summary.company_details.company_name`/
// `.applicant.full_name`, added 2026-08-07, company_details replacing the flat `client_name`
// string 2026-08-11) — see `prospectiveInsuredName` below — so it no longer needs one of these.
const PROPOSED_COVER_PERIOD_PLACEHOLDER = "12 months from inception (confirmed at full quotation stage)";

/** "Date Issued" has no stored backend timestamp (`Report` has no `published_at`) — the natural,
 * honest reading for a printed/downloaded document is the moment it was generated, i.e. now. */

function apportionmentRows(categories: StructuredSummaryRpvCategory[], totalPremium: number | null) {
  return categories.map((category) => {
    const share =
      totalPremium != null && totalPremium > 0 && category.category_premium != null
        ? category.category_premium / totalPremium
        : null;
    return { ...category, share };
  });
}

/**
 * Client/broker-facing "Very Rough Indication" quote — a deliberately reduced view of the same
 * `Report.structured_summary` already fetched for `ReportDocument`, modelled on
 * `docs/architecture/VRI_Sample_Report_Client_Broker.pdf`. Never renders `report.sections[]`
 * (the underwriter's internal-authored Markdown analysis) or any of the internal-only structured
 * fields `StructuredSummarySections` shows (risk findings, pricing breakdown, fact-finder
 * checklist, fleet-rating workings, underwriter next steps) — only the headline premium, the
 * fleet apportionment table (Haulage Fleet only), the broker-facing next steps, and (added
 * 2026-08-07) `key_rating_factors` — a deterministic consolidation of fields already covered
 * elsewhere, generic enough for either audience (demo guide §7). (A sibling
 * `assumptions_and_exclusions` section was removed 2026-09-09 — the backend dropped the field
 * entirely once it was confirmed to be a verbatim relabel of the Fact-Finder Checklist's own
 * `missing` rows, not distinct data.)
 *
 * "Prospective Insured" is now backed by `structured_summary.company_details.company_name`
 * (Haulage Fleet — `company_details` replaced the flat `client_name` string 2026-08-11) or
 * `.applicant.full_name` (personal lines), added 2026-08-07 — renders "—" when neither is present
 * rather than a fabricated name. Broker name and proposed cover period still have no backing field
 * anywhere in the API, so those two still render static, submission-agnostic copy rather than a
 * fabricated specific value. "Date Issued" uses the moment this document is generated (`Report`
 * has no `published_at` to use instead).
 */
export function ClientQuoteDocument({
  report,
  submissionCreatedAt,
  brokerName,
  brokerageName,
}: {
  report: Report;
  submissionCreatedAt?: string | null;
  brokerName?: string | null;
  brokerageName?: string | null;
}) {
  const issuedAt = new Date();
  const summary = report.structured_summary;
  const invoice = summary?.invoice ?? null;
  const pricing = summary?.pricing ?? null;
  const rpv = summary?.rpv_apportionment ?? null;
  const brokerNextSteps = toArray(summary?.next_steps?.broker);
  const prospectiveInsuredName =
    summary?.company_details?.company_name ?? summary?.applicant?.full_name ?? null;
  const keyRatingFactors = toArray(summary?.key_rating_factors);

  const headlineAmount =
    invoice?.total_payable != null ? formatCurrency(invoice.total_payable) : pricing?.estimated_annual_premium ?? null;

  const categories = toArray(rpv?.categories).filter((category) => (category.count ?? 0) > 0);
  const totalPremium =
    invoice?.total_payable ??
    rpv?.advisory_total_premium ??
    (categories.length > 0
      ? categories.reduce((sum, category) => sum + (category.category_premium ?? 0), 0)
      : null);
  const rows = apportionmentRows(categories, totalPremium);
  const totalCount = categories.reduce((sum, category) => sum + (category.count ?? 0), 0);

  const sections: Array<{ title: string; content: ReactNode | null }> = [
    {
      title: "Submission Details",
      content: (
        <table className="w-full border-collapse text-sm">
          <tbody>
            {[
              { label: "Broker", value: [brokerName, brokerageName].filter(Boolean).join(", ") || "—" },
              { label: "Prospective Insured", value: prospectiveInsuredName ?? "—" },
              { label: "VRI Reference", value: vriReference(report.id) },
              { label: "Date Submitted", value: formatDateTime(submissionCreatedAt) },
              { label: "Date Issued", value: formatDateTime(issuedAt.toISOString()) },
              { label: "Proposed Cover Period", value: PROPOSED_COVER_PERIOD_PLACEHOLDER },
            ].map((row) => (
              <tr key={row.label}>
                <td className="w-1/3 border-b border-slate-200 px-3 py-2 text-slate-500">{row.label}</td>
                <td className="border-b border-slate-200 px-3 py-2 font-semibold text-slate-900">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    },
    {
      title: "Indicative Price",
      content:
        headlineAmount != null ? (
          <div className="rounded-lg border-2 border-report-navy-300 bg-gradient-to-br from-report-navy-50 to-indigo-100/60 p-8">
            <div className="rounded-lg border-2 border-report-navy-300 bg-white/80 px-6 py-6 text-center shadow-sm">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Estimated Annual Premium (VRI)
              </p>
              <p className="font-serif text-5xl font-extrabold tracking-tight text-report-navy-800">
                {headlineAmount}
              </p>
            </div>
          </div>
        ) : null,
    },
    {
      title: "Premium Apportionment",
      content:
        rows.length > 0 ? (
          <>
            <p className="mb-4 text-sm text-slate-600">
              Indicative apportionment across the declared vehicle fleet and covers, based on the
              data supplied. Final apportionment will be confirmed at full quotation stage.
            </p>
            <ColumnBox title="By Vehicle Category">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                        Vehicle Category
                      </th>
                      <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                        Fleet Count
                      </th>
                      <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                        Cover Type
                      </th>
                      <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                        Apportioned Premium
                      </th>
                      <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                        Share
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={`${row.vehicle_type ?? ""}-${row.cover ?? index}`}>
                        <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{row.vehicle_type}</td>
                        <td className="border-b border-slate-200 px-3 py-2 text-center text-slate-700">
                          {row.count}
                        </td>
                        <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{row.cover}</td>
                        <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                          {formatCurrency(row.category_premium)}
                        </td>
                        <td className="border-b border-slate-200 px-3 py-2 text-right text-slate-700">
                          {row.share != null ? formatPercent(row.share) : "—"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-report-navy-50 font-bold text-slate-900">
                      <td className="px-3 py-2 text-sm">Total</td>
                      <td className="px-3 py-2 text-center text-sm">{totalCount}</td>
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2 text-right text-sm">{formatCurrency(totalPremium)}</td>
                      <td className="px-3 py-2 text-right text-sm">100%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </ColumnBox>
          </>
        ) : null,
    },
    {
      title: "Key Rating Factors Considered",
      content:
        keyRatingFactors.length > 0 ? (
          <ul className="space-y-2 text-sm text-slate-700">
            {keyRatingFactors.map((factor, index) => (
              <li key={index} className="flex items-start gap-2">
                <span className="mt-0.5 font-bold text-sky-600">→</span>
                {factor}
              </li>
            ))}
          </ul>
        ) : null,
    },
    {
      title: "Basis of This Indication",
      content: (
        <div className="space-y-3 text-sm leading-relaxed text-slate-700">
          <p>
            This VRI has been prepared on Cover Compass Go from the information in the
            broker&rsquo;s submission. It has not yet been presented to insurers, and the
            documents behind it have not yet been verified.
          </p>
          <p>
            The figure assumes the information supplied is accurate and complete. Material
            differences found once insurers review the risk (for example, claims history, fleet
            composition, or risk address) may result in a materially different premium at
            quotation stage.
          </p>
        </div>
      ),
    },
    {
      title: "Next Steps",
      content: brokerNextSteps.length > 0 ? <NextStepsGroup heading="For Broker / Policyholder" steps={brokerNextSteps} /> : null,
    },
  ];
  const visibleSections = sections.filter(
    (section): section is { title: string; content: ReactNode } => section.content != null,
  );

  return (
    <article className="report-document mx-auto max-w-4xl overflow-hidden rounded-lg bg-white text-slate-900 shadow-sm print:max-w-none print:rounded-none print:shadow-none">
      <ReportCoverPage
        report={report}
        summary={summary}
        variant="letterhead"
        badgeLabel="Very Rough Indication"
        headline="Very Rough Indication (VRI)"
        description="Preliminary Price Value Report"
      />

      <div className="border-l-4 border-amber-500 bg-amber-50 px-8 py-5 sm:px-10">
        <p className="text-sm font-bold text-amber-900">This is NOT a formal quotation.</p>
        <p className="mt-1 text-sm text-amber-800">
          This VRI is a preliminary, non-binding price indication produced from the information
          supplied at submission stage. It does not constitute an offer of insurance and is
          subject to insurers&rsquo; review and verification of the risk data. A firm, bindable
          premium is only available once an insurer has quoted.
        </p>
      </div>

      <div className="space-y-8 px-8 py-8 sm:px-10">
        {visibleSections.map((section, index) => (
          <section key={section.title} className="report-section">
            <SectionHeading number={index + 1} title={section.title} />
            {section.content}
          </section>
        ))}
      </div>

      <footer className="border-t border-slate-200 bg-white px-8 py-6 text-xs leading-relaxed text-slate-500 sm:px-10">
        This document is confidential and intended solely for the named broker and prospective
        insured. This VRI is produced in part by an automated system and is reviewed by the
        placement desk before it is published. Insurers set the final terms.
      </footer>
    </article>
  );
}
