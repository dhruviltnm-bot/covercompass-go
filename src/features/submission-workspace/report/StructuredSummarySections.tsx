import type { ReactNode } from "react";
import { cx, formatCurrency, formatPercent, toArray } from "@/lib/utils";
import { SectionHeading } from "@/components/report/SectionHeading";
import type {
  StructuredSummary,
  StructuredSummaryClaimDetail,
  StructuredSummaryCompanyDetails,
  StructuredSummaryFactFinderItem,
  StructuredSummaryFinding,
  StructuredSummaryFleetRatingVariant,
} from "@/api/types";

const DECISION_TONE: Record<string, { header: string; badge: string }> = {
  pass: { header: "border-emerald-300 from-emerald-50 to-emerald-100/60", badge: "bg-emerald-100 text-emerald-800" },
  fail: { header: "border-red-300 from-red-50 to-red-100/60", badge: "bg-red-100 text-red-800" },
  review: { header: "border-amber-300 from-amber-50 to-amber-100/60", badge: "bg-amber-100 text-amber-800" },
};
const DEFAULT_DECISION_TONE = {
  header: "border-slate-300 from-slate-50 to-indigo-50",
  badge: "bg-white text-slate-800 ring-1 ring-inset ring-slate-300",
};

type ReportSectionEntry = { title: string; content: ReactNode };

/**
 * Builds the ordered, numbered list of `Report.structured_summary` sections — the raw AI-
 * extraction JSON behind `created_from_ai_review_id` (CLAUDE.md §13, demo guide §7/§8), rendered
 * as bespoke cards/tables matching the reference report's styling rather than as Markdown prose.
 * A plain function (not a component) so `ReportDocument` can read `.length` to continue "Section
 * 0X" numbering into its own Markdown `sections[]` afterwards, and so this list can't drift from
 * what's actually rendered — each entry's `content` is already known non-null.
 *
 * Every field can independently be `null`/absent — each `*Content` helper below returns `null`
 * when its own data is absent, and only entries with non-null content survive into the returned
 * list. This supplements, and never replaces, the report's `sections[]` Markdown — that remains
 * the only underwriter-editable/approvable content (SectionEditor edits `sections[]`, not
 * `structured_summary`, which always reflects the original AI extraction).
 *
 * `mode: "short"` (added for the Short Report view) condenses the risk-findings and fact-finder-
 * checklist content down to only the entries that actually need underwriter attention — those are
 * the only two blocks here with an explicit per-item pass/fail marker (`severity`/`status`) to
 * filter on. Everything else has no "fulfilled" concept to hide and renders identically in both
 * modes — the underlying analysis is never altered, only which already-satisfactory rows are
 * omitted from view.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function buildStructuredSummarySections(
  summary: StructuredSummary | null,
  mode: "full" | "short" = "full",
): ReportSectionEntry[] {
  if (!summary) return [];

  const hasLegacyDecisionData =
    summary.premium != null ||
    summary.recommendation != null ||
    summary.risk_score != null ||
    summary.policy_number != null;

  // Section order follows the "pyramid principle" underwriting/actuarial reports are written to
  // (conclusion -> key findings/caveats -> supporting evidence -> technical workings -> compliance
  // gaps -> actions), not the order these fields happen to sit in the raw AI JSON:
  //
  //  1. Decision             — the headline verdict a reader wants first (the price itself is
  //     already on the cover letterhead — see `ReportCoverPage` — so the standalone "Quotation"
  //     invoice-breakdown section was removed 2026-09-08 as redundant with it).
  //  2. Risk Findings        — the "why" behind that headline, read before any raw data.
  //  3. Coverage Issues      — the specific red flags the assessment above surfaced.
  //  4. Key Rating Factors   — added 2026-08-07: what was weighed to reach the headline figure.
  //  5. Company/Applicant..Fleet — supporting risk evidence, broad (who/what) to granular (loss
  //     history). Company Details (Haulage Fleet's "who") and Applicant & Household (personal
  //     lines' "who") are mutually exclusive in practice — each renders nothing when its own
  //     product line's fields are absent.
  //  6. RPV/Pricing          — the technical rating workings behind the headline figure.
  //  7. Fact-Finder Checklist— the data-completeness gate that justifies the Next Steps below it.
  //     (An "Assumptions & Exclusions" section, added 2026-08-07, was removed by the backend
  //     2026-09-09 — it was a mechanical relabel of this checklist's own `missing` rows, a
  //     verbatim duplicate once this component started rendering `structured_summary` directly.)
  //  8. Next Steps           — always last, per standard report convention.
  const candidates: Array<{ title: string; content: ReactNode | null }> = [
    {
      title: "VRI Determination",
      content:
        summary.decision != null || summary.pricing?.estimated_annual_premium != null
          ? decisionContent(summary.decision ?? null, summary.pricing ?? null)
          : hasLegacyDecisionData
            ? legacyDecisionContent(summary)
            : null,
    },
    {
      title: "Risk Assessment & VRI Findings",
      content: riskFindingsContent(summary.risk_findings ?? null, mode),
    },
    { title: "Coverage Issues Flagged", content: coverageIssuesContent(summary.coverage_issues ?? null) },
    { title: "Key Rating Factors Considered", content: keyRatingFactorsContent(summary.key_rating_factors ?? null) },
    { title: "Company Details", content: companyDetailsContent(summary.company_details ?? null) },
    {
      title: "Applicant & Household Details",
      content: applicantHouseholdContent(summary.applicant ?? null, summary.additional_drivers ?? null),
    },
    { title: "Vehicle Details & Specifications", content: vehicleContent(summary.vehicle ?? null) },
    { title: "Driving History & Licence Details", content: drivingHistoryContent(summary.driving_history ?? null) },
    { title: "Claims History", content: claimsContent(summary.claims ?? null) },
    { title: "Fleet Rating — Claims Experience by Period", content: fleetRatingContent(summary.fleet_rating ?? null) },
    {
      title: "Rate Per Vehicle (RPV) Apportionment",
      content: rpvApportionmentContent(summary.rpv_apportionment ?? null),
    },
    { title: "VRI Pricing Breakdown", content: pricingContent(summary.pricing ?? null) },
    {
      title: "Fact-Finder Compliance Checklist",
      content: factFinderChecklistContent(summary.fact_finder_checklist ?? null, mode),
    },
    { title: "Next Steps & Recommended Actions", content: nextStepsContent(summary.next_steps ?? null) },
  ];

  return candidates.filter((entry): entry is ReportSectionEntry => entry.content != null);
}

/** Renders `buildStructuredSummarySections`'s output with numbered "SECTION 0X" headings. */
export function StructuredSummarySections({
  summary,
  mode = "full",
}: {
  summary: StructuredSummary | null;
  mode?: "full" | "short";
}) {
  const sections = buildStructuredSummarySections(summary, mode);
  return (
    <>
      {sections.map((section, index) => (
        <section key={section.title} className="report-section">
          <SectionHeading number={index + 1} title={section.title} />
          {section.content}
        </section>
      ))}
    </>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-4 border-b-2 border-slate-200 pb-3 text-lg font-bold text-slate-900">
      {children}
    </h2>
  );
}

/** Plain subheading + underline for a labelled sub-block within a section — matches the
 * reference report's "Prospective Insured"/"Premium by Vehicle Category" style (a bold label
 * above a full-width table, not a bordered card).
 *
 * No outer `print-avoid-break` here (removed — see `print-keep-with-next` below): most callers'
 * tables are a handful of rows and always fit a page regardless, but the Fact-Finder Checklist and
 * Assumptions & Exclusions tables can run long enough to exceed the space left on a fresh page
 * after the section's own "SECTION 0X" heading — with the whole box marked atomic, that pushed the
 * *entire* table to the next page, orphaning the heading alone. Individual `<tr>`s already avoid
 * splitting mid-row (`index.css`'s generic `table tr` rule), so letting the table paginate row by
 * row instead fixes the orphan without an ugly mid-row split. `print-keep-with-next` on the title
 * keeps it glued to whatever comes right after it, so the title itself can never be stranded either. */
export function ColumnBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="print-keep-with-next mb-3 border-b border-slate-200 pb-2 text-sm font-bold text-report-navy-800">
        {title}
      </h3>
      {children}
    </div>
  );
}

function KeyValueTable({ rows }: { rows: Array<{ label: string; value: string | number | null | undefined }> }) {
  const present = rows.filter((row) => row.value != null && row.value !== "");
  if (present.length === 0) return null;
  return (
    <table className="w-full border-collapse text-sm">
      <tbody>
        {present.map((row) => (
          <tr key={row.label}>
            <td className="border-b border-slate-200 px-3 py-2 text-slate-500">{row.label}</td>
            <td className="border-b border-slate-200 px-3 py-2 font-semibold text-slate-900">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function legacyDecisionContent(summary: StructuredSummary): ReactNode {
  const stats = [
    { label: "Policy number", value: summary.policy_number },
    { label: "Vehicles", value: summary.vehicles },
    { label: "Drivers", value: summary.drivers },
    { label: "Claims (5yr)", value: summary.claims_5yr },
    { label: "Risk score", value: summary.risk_score },
  ].filter((stat) => stat.value != null);

  return (
    <div className="rounded-lg border-2 border-slate-300 bg-gradient-to-br from-slate-50 to-indigo-50 p-8">
      {summary.premium != null && (
        <div className="mb-6 text-center">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Indicative premium</p>
          <p className="font-serif text-3xl font-bold text-report-navy-800">{summary.premium}</p>
        </div>
      )}

      {stats.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{stat.label}</p>
              <p className="text-sm font-semibold text-slate-800">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {summary.recommendation != null && (
        <div className="rounded-md border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
          <strong className="text-slate-900">Recommendation: </strong>
          {summary.recommendation}
        </div>
      )}

      <p className="mt-6 text-xs italic text-slate-400">
        Extracted directly from the VRI analysis — not a calculated pricing/rating decision (no
        rating engine backs this figure).
      </p>
    </div>
  );
}

function decisionContent(
  decision: StructuredSummary["decision"],
  pricing: StructuredSummary["pricing"],
): ReactNode | null {
  // Single source of truth for the headline figure: the same `estimated_annual_premium` already
  // shown in the Pricing section below (CLAUDE.md §13 — never fabricate or re-derive a number).
  // Deliberately ignores `decision.vri_amount` so there is only ever one figure on the report,
  // not two LLM-produced values that could silently diverge.
  const roughIndication = pricing?.estimated_annual_premium ?? null;
  if (!decision && roughIndication == null) return null;
  const tone = (decision?.status && DECISION_TONE[decision.status.toLowerCase()]) || DEFAULT_DECISION_TONE;

  return (
    <div className={cx("rounded-lg border-2 bg-gradient-to-br p-8", tone.header)}>
      {roughIndication != null && (
        <div className="mb-6 rounded-lg border-2 border-report-navy-300 bg-white/80 px-6 py-6 text-center shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Very rough indication</p>
          <p className="font-serif text-5xl font-extrabold tracking-tight text-report-navy-800">{roughIndication}</p>
        </div>
      )}

      {decision?.status_headline != null && (
        <div className="mb-4 flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-center">
          <span
            className={cx(
              "inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
              tone.badge,
            )}
          >
            {decision.status ?? "Status"}
          </span>
          <p className="text-lg font-bold text-slate-900">{decision.status_headline}</p>
        </div>
      )}

      {decision?.status_detail != null && (
        <p className="mb-4 text-center text-sm text-slate-600">{decision.status_detail}</p>
      )}

      {decision?.decision_summary != null && (
        <div className="rounded-md border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
          {decision.decision_summary}
        </div>
      )}

      {roughIndication != null && (
        <div className="mt-4 rounded-md border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
          <p className="mb-2 font-bold text-slate-900">VRI Decision Summary:</p>
          <p>
            On the information supplied, this submission can be given a Very Rough Indication
            of <strong>{roughIndication}</strong>. This is an early, non-binding guide to price:
            the final premium is set by the insurers approached and may change once they have
            reviewed the full submission.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Previously only rendered inside the legacy decision card — which never renders once
 * `decision`/`pricing` are populated, and never renders at all for a fleet report (no
 * `premium`/`policy_number`/etc. legacy fields). `coverage_issues` is independent of both, so it
 * gets its own always-checked section here instead — this is what actually surfaces it for a
 * Haulage Fleet direct-entry report (demo guide §6a/§7's 2026-08-04 update: `coverage_issues` is
 * now populated on that path too).
 */
function coverageIssuesContent(issues: string[] | null | undefined): ReactNode | null {
  const list = toArray(issues);
  if (list.length === 0) return null;

  return (
    <ul className="space-y-2 text-sm text-slate-700">
      {list.map((issue, index) => (
        <li
          key={index}
          className="print-avoid-break flex items-start gap-2 rounded-md border-l-4 border-amber-500 bg-amber-50 p-3"
        >
          <span className="mt-0.5 font-bold text-amber-600">→</span>
          {issue}
        </li>
      ))}
    </ul>
  );
}

/**
 * Added 2026-08-07 — a deterministic consolidation of fields already elsewhere on
 * `StructuredSummary` (never a new AI call), sourced from the client's separate sample broker
 * report (demo guide §7). Applies identically to both product lines.
 */
function keyRatingFactorsContent(factors: string[] | null | undefined): ReactNode | null {
  const list = toArray(factors);
  if (list.length === 0) return null;

  return (
    <ul className="space-y-2 text-sm text-slate-700">
      {list.map((factor, index) => (
        <li key={index} className="flex items-start gap-2">
          <span className="mt-0.5 font-bold text-sky-600">→</span>
          {factor}
        </li>
      ))}
    </ul>
  );
}

/**
 * Haulage Fleet only — the prospective insured's own company information, replacing the flat
 * `client_name` string (2026-08-11 — see `StructuredSummaryCompanyDetails`'s doc comment in
 * api/types.ts). Plays the same "who is being insured" role the Applicant & Household section
 * plays for personal lines; the two are mutually exclusive in practice since only one product
 * line's fields are ever populated on a given report.
 */
function companyDetailsContent(companyDetails: StructuredSummaryCompanyDetails | null): ReactNode | null {
  if (!companyDetails) return null;

  return (
    <ColumnBox title="Prospective Insured">
      <KeyValueTable
        rows={[
          { label: "Company Name", value: companyDetails.company_name },
          { label: "Trading Address", value: companyDetails.trading_address },
          { label: "Business Entity Type", value: companyDetails.business_entity_type },
          { label: "Business Trade", value: companyDetails.business_trade },
          { label: "Business Type", value: companyDetails.business_type },
          { label: "Company Registration Number", value: companyDetails.company_registration_number },
          { label: "Business Established", value: companyDetails.business_established_date },
          { label: "Director Bankruptcy/Disqualification History", value: companyDetails.director_bankruptcy_history },
          { label: "Company Website", value: companyDetails.company_website },
          { label: "Contact Name", value: companyDetails.contact_name },
          { label: "Contact Email", value: companyDetails.contact_email },
          { label: "VAT Registered", value: companyDetails.vat_registered },
        ]}
      />
    </ColumnBox>
  );
}

function applicantHouseholdContent(
  applicant: StructuredSummary["applicant"],
  additionalDrivers: StructuredSummary["additional_drivers"],
): ReactNode | null {
  const drivers = toArray(additionalDrivers);
  if (!applicant && drivers.length === 0) return null;

  return (
    <div className="space-y-4">
      {applicant && (
        <ColumnBox title="Primary Applicant">
          <KeyValueTable
            rows={[
              { label: "Full Name", value: applicant.full_name },
              { label: "Date of Birth", value: applicant.date_of_birth },
              { label: "Occupation", value: applicant.occupation },
              { label: "Employment Status", value: applicant.employment_status },
              { label: "Current Address", value: applicant.current_address },
              { label: "Years at Address", value: applicant.years_at_address },
              { label: "Marital Status", value: applicant.marital_status },
            ]}
          />
        </ColumnBox>
      )}

      {drivers.map((driver, index) => (
        <ColumnBox
          key={driver.full_name ?? index}
          title={driver.relationship ? `Additional Driver (${driver.relationship})` : "Additional Driver"}
        >
          <KeyValueTable
            rows={[
              { label: "Full Name", value: driver.full_name },
              { label: "Date of Birth", value: driver.date_of_birth },
              { label: "Relationship", value: driver.relationship },
              {
                label: "Driving Experience",
                value:
                  driver.driving_experience_years != null
                    ? `${driver.driving_experience_years} years${driver.licence_type ? ` (${driver.licence_type})` : ""}`
                    : driver.licence_type,
              },
              { label: "Claims History", value: driver.claims_summary },
            ]}
          />
        </ColumnBox>
      ))}
    </div>
  );
}

function vehicleContent(vehicle: StructuredSummary["vehicle"]): ReactNode | null {
  if (!vehicle) return null;
  const features = toArray(vehicle.security_features);

  return (
    <div className="space-y-4">
      <ColumnBox title="Vehicle Information">
        <KeyValueTable
          rows={[
            { label: "Make & Model", value: vehicle.make_model },
            { label: "Registration", value: vehicle.registration },
            { label: "Year", value: vehicle.year },
            { label: "Engine", value: vehicle.engine },
            { label: "Transmission", value: vehicle.transmission },
            { label: "Annual Mileage", value: vehicle.annual_mileage },
            { label: "Primary Use", value: vehicle.primary_use },
            { label: "Overnight Parking", value: vehicle.overnight_parking },
          ]}
        />
      </ColumnBox>

      {features.length > 0 && (
        <ColumnBox title="Security & Protection">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                  Feature
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {features.map((feature, index) => {
                const isFitted = !feature.status?.toLowerCase().trim().startsWith("not");
                return (
                  <tr key={feature.feature ?? index}>
                    <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{feature.feature}</td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right">
                      <span
                        className={cx(
                          "inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold",
                          isFitted ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800",
                        )}
                      >
                        {isFitted ? "✓" : "✗"} {feature.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ColumnBox>
      )}
    </div>
  );
}

function drivingHistoryContent(entries: StructuredSummary["driving_history"]): ReactNode | null {
  const list = toArray(entries);
  if (list.length === 0) return null;

  return (
    <div className="space-y-4">
      {list.map((entry, index) => (
        <ColumnBox key={entry.full_name ?? index} title={entry.full_name ?? "Licence"}>
          <KeyValueTable
            rows={[
              { label: "Driving Licence Type", value: entry.licence_type },
              { label: "Years Driving", value: entry.years_driving },
              { label: "Licence Expiry Date", value: entry.licence_expiry_date },
              { label: "Penalty Points", value: entry.penalty_points },
              { label: "Convictions", value: entry.convictions },
              { label: "Disqualifications", value: entry.disqualifications },
              { label: "Medical Conditions", value: entry.medical_conditions },
            ]}
          />
        </ColumnBox>
      ))}
    </div>
  );
}

function claimDetailLine(detail: StructuredSummaryClaimDetail): string {
  const parts: string[] = [];
  if (detail.type) parts.push(detail.type);
  if (detail.amount) parts.push(`Amount: ${detail.amount}`);
  if (detail.fault_percentage != null) parts.push(`Fault: ${detail.fault_percentage}%`);
  if (detail.status) parts.push(`Status: ${detail.status}`);
  if (detail.notes) parts.push(detail.notes);
  return parts.join(" — ");
}

function claimsContent(claims: StructuredSummary["claims"]): ReactNode | null {
  if (!claims) return null;
  const byYear = toArray(claims.by_year);
  const detail = toArray(claims.detail);
  if (byYear.length === 0 && detail.length === 0) return null;

  return (
    <div className="space-y-4">
      {byYear.length > 0 && (
        <ColumnBox title="Claims Summary by Year">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                  Year
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                  Claims
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                  Total Cost
                </th>
              </tr>
            </thead>
            <tbody>
              {byYear.map((row, index) => (
                <tr key={row.year ?? index}>
                  <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{row.year}</td>
                  <td className="border-b border-slate-200 px-3 py-2 text-center font-medium text-slate-800">
                    {row.count}
                  </td>
                  <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                    {row.total_cost}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ColumnBox>
      )}

      {detail.length > 0 && (
        <ColumnBox title="Claim Details & Circumstances">
          <ul className="space-y-2 text-sm text-slate-700">
            {detail.map((claim, index) => (
              <li key={index} className="flex items-start gap-2">
                <span className="mt-0.5 font-bold text-sky-600">→</span>
                <span>
                  {claim.date && <strong className="text-slate-900">{claim.date}: </strong>}
                  {claimDetailLine(claim)}
                </span>
              </li>
            ))}
          </ul>
        </ColumnBox>
      )}
    </div>
  );
}

function factFinderChecklistContent(
  checklist: StructuredSummary["fact_finder_checklist"],
  mode: "full" | "short" = "full",
): ReactNode | null {
  if (!checklist) return null;
  const items = toArray(checklist.items);
  if (items.length === 0 && checklist.summary_statement == null) return null;

  const isComplete = (entry: StructuredSummaryFactFinderItem) =>
    entry.status?.toLowerCase().trim() === "complete";
  const visibleItems = mode === "short" ? items.filter((entry) => !isComplete(entry)) : items;
  const hiddenCount = items.length - visibleItems.length;

  if (mode === "short" && items.length > 0 && visibleItems.length === 0) {
    return (
      <div className="print-avoid-break rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm text-slate-700">
        <span className="mr-1 font-bold text-emerald-600">✓</span>
        All {items.length} fact-finder item{items.length === 1 ? "" : "s"} complete — nothing
        outstanding.
      </div>
    );
  }

  return (
    <ColumnBox title={checklist.template_name ?? "Fact-Finder Checklist"}>
      {hiddenCount > 0 && (
        <p className="mb-3 text-xs italic text-slate-400">
          {hiddenCount} complete item{hiddenCount === 1 ? "" : "s"} not shown — see the Full Report
          for the complete checklist.
        </p>
      )}
      {visibleItems.length > 0 && (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                Item
              </th>
              <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                Status
              </th>
              <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                Notes
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((entry, index) => {
              const complete = isComplete(entry);
              return (
                <tr key={entry.item ?? index}>
                  <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{entry.item}</td>
                  <td className="border-b border-slate-200 px-3 py-2">
                    <span
                      className={cx(
                        "inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold",
                        complete ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800",
                      )}
                    >
                      {complete ? "✓" : "⚠"} {entry.status}
                    </span>
                  </td>
                  <td className="border-b border-slate-200 px-3 py-2 text-slate-600">{entry.notes}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {checklist.summary_statement != null && (
        <p className={cx("text-sm text-slate-600", items.length > 0 && "mt-4")}>{checklist.summary_statement}</p>
      )}
    </ColumnBox>
  );
}

function pricingContent(pricing: StructuredSummary["pricing"]): ReactNode | null {
  if (!pricing) return null;
  const adjustments = toArray(pricing.adjustments);
  const hasAnyField =
    pricing.base_premium != null ||
    adjustments.length > 0 ||
    pricing.subtotal != null ||
    pricing.insurance_premium_tax != null ||
    pricing.estimated_annual_premium != null;
  if (!hasAnyField) return null;

  return (
    <>
      <ColumnBox title="Premium Calculation">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {pricing.base_premium != null && (
              <tr>
                <td className="border-b border-slate-200 px-3 py-2 text-slate-700">Base premium</td>
                <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                  {pricing.base_premium}
                </td>
              </tr>
            )}
            {adjustments.map((adjustment, index) => (
              <tr key={adjustment.label ?? index}>
                <td className="border-b border-slate-200 px-3 py-2 text-slate-700">
                  {adjustment.label}
                  {adjustment.reason != null && (
                    <span className="block text-xs text-slate-400">{adjustment.reason}</span>
                  )}
                </td>
                <td
                  className={cx(
                    "border-b border-slate-200 px-3 py-2 text-right font-medium",
                    adjustment.direction === "discount" ? "text-emerald-700" : "text-slate-900",
                  )}
                >
                  {adjustment.amount}
                  {adjustment.percentage != null && (
                    <span className="ml-1 text-xs text-slate-400">({adjustment.percentage}%)</span>
                  )}
                </td>
              </tr>
            ))}
            {pricing.subtotal != null && (
              <tr>
                <td className="border-b border-slate-200 px-3 py-2 font-semibold text-slate-800">Subtotal</td>
                <td className="border-b border-slate-200 px-3 py-2 text-right font-semibold text-slate-900">
                  {pricing.subtotal}
                </td>
              </tr>
            )}
            {pricing.insurance_premium_tax != null && (
              <tr>
                <td className="border-b border-slate-200 px-3 py-2 text-slate-700">
                  Insurance Premium Tax
                  {pricing.insurance_premium_tax.percentage != null && (
                    <span className="ml-1 text-xs text-slate-400">
                      ({pricing.insurance_premium_tax.percentage}%)
                    </span>
                  )}
                </td>
                <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                  {pricing.insurance_premium_tax.amount}
                </td>
              </tr>
            )}
            {pricing.estimated_annual_premium != null && (
              <tr className="bg-report-navy-50">
                <td className="px-3 py-2 text-base font-bold text-slate-900">Estimated annual premium</td>
                <td className="px-3 py-2 text-right text-base font-bold text-report-navy-800">
                  {pricing.estimated_annual_premium}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ColumnBox>
      <p className="mt-2 text-xs italic text-slate-400">
        Computed by the LLM following a fixed set of named rules given in the prompt, not an
        independent rating/calculation engine — indicative only.
      </p>
    </>
  );
}

const FINDING_TONE: Record<string, { box: string; badge: string; icon: string; iconText: string }> = {
  success: { box: "border-emerald-300 bg-emerald-50", badge: "bg-emerald-500 text-white", icon: "✓", iconText: "text-emerald-600" },
  warning: { box: "border-amber-300 bg-amber-50", badge: "bg-report-gold-500 text-white", icon: "⚠", iconText: "text-amber-600" },
  critical: { box: "border-red-300 bg-red-50", badge: "bg-red-500 text-white", icon: "✗", iconText: "text-red-600" },
};
const DEFAULT_FINDING_TONE = { box: "border-slate-300 bg-white", badge: "bg-slate-400 text-white", icon: "•", iconText: "text-slate-500" };

function riskFindingsContent(
  findings: StructuredSummaryFinding[] | null | undefined,
  mode: "full" | "short" = "full",
): ReactNode | null {
  const list = toArray(findings);
  if (list.length === 0) return null;

  const visible = mode === "short" ? list.filter((finding) => finding.severity !== "success") : list;
  const hiddenCount = list.length - visible.length;

  if (visible.length === 0) {
    return (
      <div className="print-avoid-break rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm text-slate-700">
        <span className="mr-1 font-bold text-emerald-600">✓</span>
        No findings require attention — all {list.length} finding{list.length === 1 ? "" : "s"} passed.
      </div>
    );
  }

  return (
    <>
      {hiddenCount > 0 && (
        <p className="mb-3 text-xs italic text-slate-400">
          {hiddenCount} satisfactory finding{hiddenCount === 1 ? "" : "s"} not shown — see the Full
          Report for the complete list.
        </p>
      )}
      <div className="space-y-3">
        {visible.map((finding, index) => {
          const tone = (finding.severity && FINDING_TONE[finding.severity]) || DEFAULT_FINDING_TONE;
          return (
            <div key={index} className={cx("print-avoid-break flex items-start gap-3 rounded-lg border p-4", tone.box)}>
              <span
                className={cx(
                  "mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold",
                  tone.badge,
                )}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <span className={tone.iconText}>{tone.icon}</span>
                  {finding.title ?? finding.category}
                </p>
                {finding.rationale && (
                  <p className="mt-1 text-sm text-slate-600">
                    {finding.rationale}
                    {finding.rating && (
                      <>
                        {" "}
                        Rating: <strong className="text-slate-800">{finding.rating}</strong>.
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/**
 * No outer `print-avoid-break` (removed — same orphaned-heading issue and fix as `ColumnBox`
 * above: a long broker/underwriter step list marked atomic could exceed the space left after the
 * section heading and get pushed whole to the next page). Each `<li>` already avoids splitting
 * mid-step below, so the list can paginate between steps instead; `print-keep-with-next` on the
 * navy header bar keeps it glued to the first step rather than being strandable itself.
 */
export function NextStepsGroup({ heading, steps }: { heading: string; steps: string[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="print-keep-with-next bg-report-navy-800 px-5 py-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-white">{heading}</h3>
      </div>
      <ol className="divide-y divide-slate-200">
        {steps.map((step, index) => (
          <li key={index} className="print-avoid-break flex items-start gap-3 px-5 py-4">
            <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-report-navy-100 text-xs font-bold text-report-navy-800">
              {index + 1}
            </span>
            <p className="text-sm leading-relaxed text-slate-700">{step}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function nextStepsContent(nextSteps: StructuredSummary["next_steps"]): ReactNode | null {
  const broker = toArray(nextSteps?.broker);
  const underwriter = toArray(nextSteps?.underwriter);
  if (broker.length === 0 && underwriter.length === 0) return null;

  return (
    <div className="space-y-4">
      {broker.length > 0 && <NextStepsGroup heading="For Broker / Policyholder" steps={broker} />}
      {underwriter.length > 0 && <NextStepsGroup heading="For the Placement Desk" steps={underwriter} />}
    </div>
  );
}

const FLEET_RATING_VARIANT_LABELS: Record<string, string> = {
  uninflated: "Uninflated",
  inflated: "Inflated",
  override: "Override",
};

/**
 * Haulage Fleet only — Claims Experience by Period (KB §3.3) and the Required Premium Variants
 * table, both previously only reachable as markdown prose (CLAUDE.md §7). `periods`/variants are
 * each independently nullable, same rule as the rest of `StructuredSummary`.
 */
function fleetRatingContent(fleetRating: StructuredSummary["fleet_rating"]): ReactNode | null {
  if (!fleetRating) return null;
  const periods = toArray(fleetRating.periods);
  const variants = (
    [fleetRating.uninflated_variant, fleetRating.inflated_variant, fleetRating.override_variant] as Array<
      StructuredSummaryFleetRatingVariant | null | undefined
    >
  ).filter((variant): variant is StructuredSummaryFleetRatingVariant => variant != null);
  if (periods.length === 0 && variants.length === 0) return null;

  return (
    <div className="space-y-4">
      {periods.length > 0 && (
        <ColumnBox title="Claims Experience by Period">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                    Year
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                    Vehicle-years
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                    Claims (revised)
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                    Claims cost (revised)
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                    Inflated CCPV
                  </th>
                  <th className="w-16 whitespace-nowrap border-b-2 border-slate-300 bg-white px-2 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                    Included
                  </th>
                </tr>
              </thead>
              <tbody>
                {periods.map((period, index) => (
                  <tr key={period.accounting_year ?? index}>
                    <td className="border-b border-slate-200 px-3 py-2 font-medium text-slate-800">
                      {period.accounting_year}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right text-slate-700">
                      {period.vehicle_years}
                    </td>
                    <td className="whitespace-nowrap border-b border-slate-200 px-3 py-2 text-center text-slate-700">
                      {period.total_claims}
                      {period.revised_claims != null && period.revised_claims !== period.total_claims && (
                        <>
                          {" "}
                          <span className="text-slate-400">→</span>{" "}
                          <span className="font-medium text-slate-900">{period.revised_claims}</span>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap border-b border-slate-200 px-3 py-2 text-right text-slate-700">
                      {formatCurrency(period.total_claims_cost)}
                      {period.revised_claims_cost != null && period.revised_claims_cost !== period.total_claims_cost && (
                        <>
                          {" "}
                          <span className="text-slate-400">→</span>{" "}
                          <span className="font-medium text-slate-900">
                            {formatCurrency(period.revised_claims_cost)}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                      {formatCurrency(period.inflated_revised_ccpv)}
                    </td>
                    <td className="whitespace-nowrap border-b border-slate-200 px-2 py-2 text-center">
                      <span
                        className={cx(
                          "text-xs font-semibold",
                          period.include ? "text-emerald-700" : "text-slate-500",
                        )}
                      >
                        {period.include ? "✓ Yes" : "No"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ColumnBox>
      )}

      {variants.length > 0 && (
        <ColumnBox title="Required Premium Variants">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                  Variant
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                  CCPV
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                  Vehicles
                </th>
                <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                  Rate required (excl. IPT)
                </th>
              </tr>
            </thead>
            <tbody>
              {variants.map((variant, index) => {
                const isOverride = variant.label === "override";
                return (
                  <tr key={variant.label ?? index} className={isOverride ? "bg-report-navy-50" : undefined}>
                    <td
                      className={cx(
                        "border-b border-slate-200 px-3 py-2 text-slate-700",
                        isOverride && "font-bold text-slate-900",
                      )}
                    >
                      {(variant.label && FLEET_RATING_VARIANT_LABELS[variant.label]) ?? variant.label}
                      {isOverride && " (used)"}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right text-slate-700">
                      {formatCurrency(variant.ccpv)}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-center text-slate-700">
                      {variant.vehicle_count}
                    </td>
                    <td
                      className={cx(
                        "border-b border-slate-200 px-3 py-2 text-right font-semibold text-slate-900",
                        isOverride && "font-bold",
                      )}
                    >
                      {formatCurrency(variant.rate_required_excl_ipt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {fleetRating.override_ccpv != null && (
            <p className="mt-3 text-sm font-semibold text-report-navy-800">
              Override CCPV used: {formatCurrency(fleetRating.override_ccpv)}
            </p>
          )}
        </ColumnBox>
      )}
    </div>
  );
}

/**
 * Haulage Fleet only — Rate Per Vehicle apportionment (KB §3.4), previously only reachable as
 * markdown prose (CLAUDE.md §7). Zero-count categories are filtered out, matching the equivalent
 * markdown table's own behaviour (it only lists categories the fleet actually has vehicles in).
 */
function rpvApportionmentContent(rpv: StructuredSummary["rpv_apportionment"]): ReactNode | null {
  if (!rpv) return null;
  const categories = toArray(rpv.categories).filter((category) => (category.count ?? 0) > 0);
  const baseRpvEntries = rpv.base_rpv ? Object.entries(rpv.base_rpv) : [];
  const hasSummaryFigures =
    rpv.target_premium != null || rpv.advisory_total_premium != null || rpv.rate_adequacy != null;
  if (categories.length === 0 && baseRpvEntries.length === 0 && !hasSummaryFigures) return null;

  const totalCount = categories.reduce((sum, category) => sum + (category.count ?? 0), 0);
  const totalPremium = categories.reduce((sum, category) => sum + (category.category_premium ?? 0), 0);

  return (
    <div className="space-y-4">
      {categories.length > 0 && (
        <ColumnBox title="Premium by Vehicle Category">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                    Vehicle type
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-800">
                    Cover
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-800">
                    Count
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                    Rate per vehicle
                  </th>
                  <th className="border-b-2 border-slate-300 bg-white px-3 py-2 text-right text-xs font-bold uppercase tracking-wide text-slate-800">
                    Category premium
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category, index) => (
                  <tr key={`${category.vehicle_type ?? ""}-${category.cover ?? index}`}>
                    <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{category.vehicle_type}</td>
                    <td className="border-b border-slate-200 px-3 py-2 text-slate-700">{category.cover}</td>
                    <td className="border-b border-slate-200 px-3 py-2 text-center text-slate-700">
                      {category.count}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right text-slate-700">
                      {formatCurrency(category.rate_per_vehicle)}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 text-right font-medium text-slate-900">
                      {formatCurrency(category.category_premium)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-report-navy-50 font-bold text-slate-900">
                  <td className="px-3 py-2" colSpan={2}>
                    Total
                  </td>
                  <td className="px-3 py-2 text-center">{totalCount}</td>
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2 text-right">{formatCurrency(totalPremium)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </ColumnBox>
      )}

      {baseRpvEntries.length > 0 && (
        <ColumnBox title="Base RPV per Cover">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {baseRpvEntries.map(([cover, value]) => (
              <div key={cover} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-center">
                <p className="text-xs text-slate-500">{cover}</p>
                <p className="text-sm font-semibold text-slate-900">{formatCurrency(value)}</p>
              </div>
            ))}
          </div>
        </ColumnBox>
      )}

      {hasSummaryFigures && (
        <div className="print-avoid-break">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {rpv.target_premium != null && (
              <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Target premium</p>
                <p className="text-lg font-semibold text-slate-900">{formatCurrency(rpv.target_premium)}</p>
              </div>
            )}
            {rpv.advisory_total_premium != null && (
              <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Advisory total premium</p>
                <p className="text-lg font-semibold text-slate-900">{formatCurrency(rpv.advisory_total_premium)}</p>
              </div>
            )}
            {rpv.rate_adequacy != null && (
              <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Advisory rate adequacy</p>
                <p className="text-lg font-semibold text-emerald-800">{formatPercent(rpv.rate_adequacy)}</p>
              </div>
            )}
          </div>
          {rpv.rate_adequacy != null && (
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Advisory rate adequacy is the advisory total premium above as a percentage of the
              target premium above — a rough, per-category check made before the fleet-wide
              discount and tax are applied. See the estimated annual premium and adequacy badge on
              the cover for the definitive figure against the actual discounted premium.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
