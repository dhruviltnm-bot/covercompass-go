import { cx, formatCurrency, formatDate, formatPercent, toArray, vriReference } from "@/lib/utils";
import type { Report, StructuredSummary } from "@/api/types";

// Presentation-layer labels only, keyed off the real `Submission.product_line` value: the
// underlying field/value is never renamed, only how it reads on the cover.
const PRODUCT_LINE_LABEL: Record<string, string> = {
  haulage_fleet: "Motor Fleet — Haulage",
  personal_motor: "Personal Motor",
};

const PRODUCT_LINE_HEADLINE: Record<string, string> = {
  haulage_fleet: "Motor Fleet VRI Report",
  personal_motor: "Personal Motor VRI Report",
};

const PRODUCT_LINE_DESCRIPTION: Record<string, string> = {
  haulage_fleet:
    "Very Rough Indication — first-pass automated analysis of fleet composition, claims experience and compliance data, prepared before insurers are approached.",
  personal_motor:
    "Very Rough Indication — first-pass automated analysis of vehicle, driver and claims experience data, prepared before insurers are approached.",
};

type Kpi = { label: string; value: string; tone: "navy" | "gold" | "burgundy" | "green" };

const KPI_TONE_CLASSES: Record<Kpi["tone"], string> = {
  navy: "text-report-navy-800",
  gold: "text-report-gold-600",
  burgundy: "text-report-burgundy-600",
  green: "text-emerald-700",
};

function isFactFinderComplete(status: string | null | undefined) {
  return status?.toLowerCase().trim() === "complete";
}

/**
 * Letterhead/cover — modelled on the reference VRI Determination Report PDF's page 1 (dark hero
 * panel, prospective-insured/premium cards, KPI stat row). Every figure shown here is derived from
 * fields `StructuredSummarySections` already renders elsewhere on the report (CLAUDE.md §13 —
 * nothing here is a new calculation or fabricated value); this component only aggregates/reshapes
 * them for the cover layout. Degrades field-by-field when a given figure isn't present (fleet vs
 * personal-motor reports populate different subsets of `StructuredSummary`), same rule as every
 * other structured-summary renderer.
 *
 * `variant: "letterhead"` (used by the broker-facing `ClientQuoteDocument`) renders only the dark
 * hero panel — badge/title/description/metadata row — and skips the prospective-insured/premium
 * cards and the KPI stat row. Those cards surface `findings_flagged`/`satisfactory` counts, which
 * are internal risk-assessment detail `ClientQuoteDocument` deliberately never shows a broker
 * (see its own doc comment) — `variant="letterhead"` keeps the shared visual language without
 * introducing that leak. `badgeLabel`/`headline`/`description` let a letterhead caller supply its
 * own copy instead of the VRI Determination Report defaults.
 */
export function ReportCoverPage({
  report,
  summary,
  productLine,
  variant = "full",
  badgeLabel = "VRI Determination Report",
  headline: headlineOverride,
  description: descriptionOverride,
}: {
  report: Report;
  summary: StructuredSummary | null;
  productLine?: string | null;
  variant?: "full" | "letterhead";
  badgeLabel?: string;
  headline?: string;
  description?: string;
}) {
  const lineKey = productLine ?? "";
  const headline = headlineOverride ?? PRODUCT_LINE_HEADLINE[lineKey] ?? "VRI Report";
  const description =
    descriptionOverride ?? PRODUCT_LINE_DESCRIPTION[lineKey] ?? PRODUCT_LINE_DESCRIPTION.haulage_fleet;
  const submissionTypeLabel = PRODUCT_LINE_LABEL[lineKey] ?? null;

  const insuredName = summary?.company_details?.company_name ?? summary?.applicant?.full_name ?? null;
  const insuredAddress =
    summary?.company_details?.trading_address ?? summary?.applicant?.current_address ?? null;

  const insuredFacts = summary?.company_details
    ? [
        { label: "Business Type", value: summary.company_details.business_type },
        { label: "Established", value: summary.company_details.business_established_date },
        { label: "Entity Type", value: summary.company_details.business_entity_type },
        { label: "VAT Registered", value: summary.company_details.vat_registered },
      ]
    : summary?.applicant
      ? [
          { label: "Occupation", value: summary.applicant.occupation },
          { label: "Employment", value: summary.applicant.employment_status },
          { label: "Marital Status", value: summary.applicant.marital_status },
          {
            label: "Years at Address",
            value:
              summary.applicant.years_at_address != null
                ? String(summary.applicant.years_at_address)
                : null,
          },
        ]
      : [];
  const visibleFacts = insuredFacts.filter(
    (fact): fact is { label: string; value: string } => fact.value != null && fact.value !== "",
  );

  const premiumAmount =
    summary?.invoice?.total_payable != null
      ? formatCurrency(summary.invoice.total_payable)
      : (summary?.pricing?.estimated_annual_premium ?? null);

  const rateAdequacy = summary?.invoice?.rate_adequacy ?? null;
  const adequacyLabel =
    rateAdequacy != null
      ? `${rateAdequacy >= 1 ? "✓ Adequately Priced" : "⚠ Below Target"} — ${formatPercent(rateAdequacy)} of target`
      : null;

  const vehicleCount =
    toArray(summary?.rpv_apportionment?.categories).reduce((sum, category) => sum + (category.count ?? 0), 0) ||
    summary?.vehicles ||
    null;
  const claimsCount =
    toArray(summary?.claims?.by_year).reduce((sum, year) => sum + (year.count ?? 0), 0) || null;
  const claimsPeriods = toArray(summary?.fleet_rating?.periods).length || null;
  const discountPercentage = summary?.invoice?.commercial_discount_percentage ?? null;

  const statPills = [
    vehicleCount != null ? `${vehicleCount} vehicle${vehicleCount === 1 ? "" : "s"}` : null,
    claimsCount != null
      ? `${claimsCount} claim${claimsCount === 1 ? "" : "s"}${claimsPeriods ? ` / ${claimsPeriods} yrs` : ""}`
      : null,
    discountPercentage != null ? `${formatPercent(discountPercentage)} discount` : null,
  ].filter((pill): pill is string => pill != null);

  const factFinderItems = toArray(summary?.fact_finder_checklist?.items);
  const factFinderComplete = factFinderItems.filter((item) => isFactFinderComplete(item.status)).length;

  const riskFindings = toArray(summary?.risk_findings);
  const findingsFlagged = riskFindings.filter((finding) => finding.severity !== "success").length;
  const findingsSatisfactory = riskFindings.filter((finding) => finding.severity === "success").length;

  const kpis: Kpi[] = [
    vehicleCount != null ? { label: "Vehicles Rated", value: String(vehicleCount), tone: "navy" } : null,
    factFinderItems.length > 0
      ? { label: "Fact-Finder Items", value: `${factFinderComplete}/${factFinderItems.length}`, tone: "gold" }
      : null,
    riskFindings.length > 0
      ? { label: "Findings Flagged", value: String(findingsFlagged), tone: "burgundy" }
      : null,
    riskFindings.length > 0
      ? { label: "Satisfactory", value: String(findingsSatisfactory), tone: "green" }
      : null,
  ].filter((kpi): kpi is Kpi => kpi != null);

  // Same derivation `ClientQuoteDocument` already uses for its own "VRI Reference" row — there's
  // no `reference`/`published_at` field on `Report`/`Submission` (CLAUDE.md §7), so the report id
  // itself is the only stable, non-fabricated identifier available for the cover.
  const reference = vriReference(report.id);
  const reportDate = formatDate(new Date().toISOString());
  // Only the VRI Determination Report's own computed headline splits onto a second "Analysis &
  // Rating Report" line — a letterhead caller supplying its own single-line `headline` (e.g.
  // ClientQuoteDocument's "Very Rough Indication (VRI)") isn't assumed to want that suffix too.
  const headlineSecondLine = headlineOverride == null ? "Analysis & Rating Report" : null;

  return (
    <div className={cx("report-cover", variant === "letterhead" && "pb-8")}>
      <div
        className={cx(
          "relative overflow-hidden bg-gradient-to-br from-report-navy-800 to-report-navy-900 px-8 pt-10 text-white sm:px-10 sm:pt-12",
          variant === "full" ? "pb-20" : "pb-10",
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rounded-full border border-white/10"
        />
        <div className="relative">
          <span className="inline-block rounded-full bg-report-gold-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-report-navy-900">
            {badgeLabel}
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">{headline}</h1>
          {headlineSecondLine && (
            <p className="text-3xl font-bold leading-tight sm:text-4xl">{headlineSecondLine}</p>
          )}
          <p className="mt-3 max-w-2xl text-sm text-report-navy-100">{description}</p>

          <div className="mt-6 border-t border-white/20 pt-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-report-navy-300">
                  Prepared For
                </dt>
                <dd className="mt-1 text-sm font-bold">{insuredName ?? "—"}</dd>
              </div>
              {submissionTypeLabel && (
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-report-navy-300">
                    Submission Type
                  </dt>
                  <dd className="mt-1 text-sm font-bold">{submissionTypeLabel}</dd>
                </div>
              )}
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-report-navy-300">
                  Report Date
                </dt>
                <dd className="mt-1 text-sm font-bold">{reportDate}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-report-navy-300">
                  Reference
                </dt>
                <dd className="mt-1 text-sm font-bold">{reference}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {variant === "full" && (
        <>
          <div className="relative z-10 -mt-14 grid grid-cols-1 gap-6 px-8 sm:grid-cols-2 sm:px-10">
            <div className="print-avoid-break rounded-lg bg-white p-6 shadow-md">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Prospective Insured
              </p>
              <p className="mt-1 text-xl font-bold text-report-navy-800">{insuredName ?? "—"}</p>
              {insuredAddress && <p className="mt-1 text-sm text-slate-500">{insuredAddress}</p>}
              {visibleFacts.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4">
                  {visibleFacts.map((fact) => (
                    <div key={fact.label}>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {fact.label}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-800">{fact.value}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="print-avoid-break rounded-lg bg-report-navy-50 p-6 shadow-md">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Estimated Annual Premium
              </p>
              {premiumAmount != null ? (
                <p className="mt-1 text-3xl font-bold text-report-navy-800">{premiumAmount}</p>
              ) : (
                <p className="mt-1 text-sm text-slate-500">Not yet calculated</p>
              )}
              {adequacyLabel && (
                <span
                  className={cx(
                    "mt-3 inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold",
                    rateAdequacy != null && rateAdequacy >= 1
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-amber-300 bg-amber-50 text-amber-800",
                  )}
                >
                  {adequacyLabel}
                </span>
              )}
              {statPills.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {statPills.map((pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {kpis.length > 0 && (
            <div className="grid grid-cols-2 gap-4 px-8 pt-10 pb-2 sm:grid-cols-4 sm:px-10">
              {kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="print-avoid-break rounded-lg border border-slate-200 bg-white px-4 py-6 text-center"
                >
                  <p className={cx("text-3xl font-bold", KPI_TONE_CLASSES[kpi.tone])}>{kpi.value}</p>
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
