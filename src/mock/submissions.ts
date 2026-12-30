/**
 * Placement desk submissions (2026-11-17): the records behind the underwriter workspace brought over
 * from the haulage portal (submissions, documents, analysis runs, VRI reports, comments, fleet
 * vehicles, claims experience and rating calculations), with no Relentless data in them.
 *
 * Everything here is made up for the demo:
 * - `rate()` is a simple burning-cost rating engine written for the demo (claims cost per vehicle,
 *   inflated, loaded for expenses and spread across vehicle types). It is not any insurer's or
 *   partner's rating method, and its figures are examples only.
 * - `vriSummary()` and `vriSections()` build the VRI (Very Rough Indication) report from the
 *   submission's own figures.
 */
import type {
  ClaimsExperiencePeriodCreateRequest,
  FleetRatingCalculationRequest,
  ProductLine,
  ReportSectionType,
  ReportStatus,
  StructuredSummary,
  SubmissionCommentType,
  SubmissionStatus,
  VehicleCreateRequest,
} from "@/api/types";

// --- Records --------------------------------------------------------------------------------------

export interface DbSubmission {
  id: string;
  product_line: ProductLine;
  insured_company_name: string | null;
  insured_company_number: string | null;
  notes: string | null;
  status: SubmissionStatus;
  /** The broker the risk belongs to (a demo broker account). */
  broker_id: string;
  /** The broker's brokerage (2026-11-18): the desk is shared across the platform. */
  company_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  risk_scoring_required: boolean;
  vri_unlocked_at: string | null;
  archived_at: string | null;
  /**
   * The insurers (underwriter organisations) that receive it (2026-11-18, My Network). Missing on
   * submissions made before then, which every insurer sees.
   */
  recipients?: string[];
  /**
   * "everyone" when the broker also sent it to every insurer on Cover Compass; "selected" when they
   * picked some of them (2026-11-19).
   */
  send_to?: "network" | "everyone" | "selected";
}

export interface DbDocument {
  id: string;
  submission_id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  uploaded_at: string;
  uploaded_by: string;
  /** The comment this upload answered (a "more documents" request), if any. */
  comment_id: string | null;
}

/** One analysis run and the review it produces once ready (`ready_at`). */
export interface DbAnalysis {
  id: string;
  review_id: string;
  submission_id: string;
  provider: "bedrock" | "self_hosted";
  kind: "documents" | "rating";
  calculation_id: string | null;
  started_at: string;
  ready_at: string;
  review_status: "generated" | "selected_for_report" | "superseded" | "discarded";
  selected_at: string | null;
}

export interface DbReportSection {
  id: string;
  section_type: ReportSectionType;
  content: string;
  display_order: number;
  is_ai_generated: boolean;
}

export interface DbReport {
  id: string;
  submission_id: string;
  created_from_ai_review_id: string;
  status: ReportStatus;
  current_version_number: number;
  published_version_number: number | null;
  provider: "bedrock" | "self_hosted";
  sections: DbReportSection[];
  structured_summary: StructuredSummary;
  created_at: string;
  updated_at: string;
}

export interface DbApproval {
  id: string;
  report_id: string;
  reviewer_id: string;
  decision: "approved" | "rejected";
  comments: string | null;
  decided_at: string;
}

export interface DbComment {
  id: string;
  submission_id: string;
  author_id: string;
  comment: string;
  comment_type: SubmissionCommentType;
  responds_to_comment_id: string | null;
  created_at: string;
}

export interface DbVehicle extends VehicleCreateRequest {
  id: string;
  submission_id: string;
}

export interface DbClaimsPeriod extends ClaimsExperiencePeriodCreateRequest {
  id: string;
  submission_id: string;
}

export interface DbCalculation {
  id: string;
  submission_id: string;
  calculated_at: string;
  calculated_by: string;
  inputs_snapshot: Record<string, unknown>;
  result_snapshot: RatingResult;
  ai_review_id: string | null;
}

/** Things that happened, for the activity timeline. */
export interface DbEvent {
  id: string;
  submission_id: string;
  at: string;
  label: string;
  actor_id: string | null;
  action: string;
  resource_type: string;
}

export interface PlacementDeskDb {
  submissions: DbSubmission[];
  documents: DbDocument[];
  analyses: DbAnalysis[];
  reports: DbReport[];
  approvals: DbApproval[];
  comments: DbComment[];
  vehicles: DbVehicle[];
  claimsPeriods: DbClaimsPeriod[];
  calculations: DbCalculation[];
  events: DbEvent[];
}

export function emptyPlacementDesk(): PlacementDeskDb {
  return { submissions: [], documents: [], analyses: [], reports: [], approvals: [], comments: [], vehicles: [], claimsPeriods: [], calculations: [], events: [] };
}

// --- Demo rating engine ---------------------------------------------------------------------------

/** Target loss ratio and expense load per vehicle: made-up demo assumptions. */
const TARGET_LOSS_RATIO = 0.65;
const EXPENSE_PER_VEHICLE = 220;
/** How heavy each vehicle type rates against an average vehicle (demo relativities). */
const TYPE_WEIGHT: Record<string, number> = {
  Car: 0.55,
  "High-performance Cars": 0.95,
  "3.5T": 0.7,
  "7.5T": 0.95,
  "18T": 1.2,
  "26T/32T": 1.45,
  "44T": 1.7,
  "More than 44T": 1.95,
  "Special Type": 1.1,
  "Trade Plate": 0.6,
};
const COVER_WEIGHT: Record<string, number> = { COMP: 1, LUFT: 0.35, TPFT: 0.75, TPO: 0.6 };

export interface RatingResult {
  fleet_rating: NonNullable<StructuredSummary["fleet_rating"]>;
  rpv_apportionment: NonNullable<StructuredSummary["rpv_apportionment"]>;
  invoice: NonNullable<StructuredSummary["invoice"]>;
  [key: string]: unknown;
}

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;

function claimsCost(p: ClaimsExperiencePeriodCreateRequest): number {
  return (
    p.amount_claims_paid_ad + p.amount_claims_paid_ft + p.amount_claims_paid_tp +
    p.amount_claims_outstanding_ad + p.amount_claims_outstanding_ft + p.amount_claims_outstanding_tp
  );
}

export function rate(vehicles: VehicleCreateRequest[], periods: ClaimsExperiencePeriodCreateRequest[], request: FleetRatingCalculationRequest, now = Date.now()): RatingResult {
  const thisYear = new Date(now).getFullYear();
  const rows = periods.map((p) => {
    const total = claimsCost(p);
    const revisedCost = total + p.claims_smoother;
    const years = Math.max(0, thisYear - p.accounting_year);
    // `inflation_percentage` is a percentage (the claims form's "Inflation (%)": 5 means 5%).
    const factor = (1 + p.inflation_percentage / 100) ** years;
    return {
      accounting_year: p.accounting_year,
      vehicle_years: p.vehicle_years,
      total_claims: p.total_number_of_claims,
      revised_claims: p.total_number_of_claims - p.number_of_ws_and_nil_claims,
      ws_and_nil_claims: p.number_of_ws_and_nil_claims,
      total_claims_cost: round(total),
      claims_smoother: p.claims_smoother,
      revised_claims_cost: round(revisedCost),
      revised_ccpv: p.vehicle_years ? round(revisedCost / p.vehicle_years) : 0,
      inflation_factor: round(factor, 4),
      inflated_revised_ccpv: p.vehicle_years ? round((revisedCost * factor) / p.vehicle_years) : 0,
      inflated_revised_claims_cost: round(revisedCost * factor),
      claims_frequency: p.vehicle_years ? round(p.total_number_of_claims / p.vehicle_years, 4) : 0,
      revised_claims_frequency: p.vehicle_years ? round((p.total_number_of_claims - p.number_of_ws_and_nil_claims) / p.vehicle_years, 4) : 0,
      include: p.include,
    };
  });
  const used = rows.filter((r) => r.include);
  const sum = (key: keyof (typeof rows)[number]) => used.reduce((total, r) => total + Number(r[key]), 0);
  const vehicleYears = sum("vehicle_years");
  const revisedCost = sum("revised_claims_cost");
  const inflatedCost = sum("inflated_revised_claims_cost");
  const overallCcpv = vehicleYears ? round(revisedCost / vehicleYears) : 0;
  const overallInflatedCcpv = vehicleYears ? round(inflatedCost / vehicleYears) : 0;
  const vehicleCount = vehicles.length || request.number_of_vehicles_on_cce || 0;
  const rateFor = (ccpv: number) => round(ccpv / TARGET_LOSS_RATIO + EXPENSE_PER_VEHICLE);
  const variant = (label: string, ccpv: number) => ({ label, ccpv, vehicle_count: vehicleCount, rate_required_excl_ipt: rateFor(ccpv) });
  const overrideCcpv = request.override_ccpv_input > 0 ? request.override_ccpv_input : overallInflatedCcpv;
  const required = rateFor(overrideCcpv) * vehicleCount;

  // Spread the required premium across the fleet by vehicle type and cover.
  const groups = new Map<string, { vehicle_type: string; cover: string; count: number; weight: number }>();
  for (const v of vehicles) {
    const key = `${v.vehicle_type}|${v.cover}`;
    const weight = (TYPE_WEIGHT[v.vehicle_type] ?? 1) * (COVER_WEIGHT[v.cover] ?? 1);
    const group = groups.get(key) ?? { vehicle_type: v.vehicle_type, cover: v.cover, count: 0, weight };
    group.count += 1;
    groups.set(key, group);
  }
  const totalWeight = [...groups.values()].reduce((t, g) => t + g.weight * g.count, 0) || 1;
  const categories = [...groups.values()].map((g) => {
    const perVehicle = round((required * g.weight) / totalWeight, 0);
    return { vehicle_type: g.vehicle_type, cover: g.cover, count: g.count, rate_per_vehicle: perVehicle, category_premium: perVehicle * g.count };
  });
  const advisory = categories.reduce((t, c) => t + c.category_premium, 0) || round(required, 0);
  const baseRpv: Record<string, number> = {};
  for (const cover of new Set(vehicles.map((v) => v.cover))) {
    const inCover = categories.filter((c) => c.cover === cover);
    const count = inCover.reduce((t, c) => t + c.count, 0);
    baseRpv[cover] = count ? round(inCover.reduce((t, c) => t + c.category_premium, 0) / count, 0) : 0;
  }
  const discount = round(advisory * request.commercial_discount_percentage);
  const discounted = round(advisory - discount);
  const ipt = round(discounted * request.ipt_percentage);
  return {
    fleet_rating: {
      periods: rows,
      subtotals: {
        overall_ccpv: overallCcpv,
        overall_inflated_ccpv: overallInflatedCcpv,
        total_claims: sum("total_claims"),
        revised_claims: sum("revised_claims"),
        ws_and_nil_claims: sum("ws_and_nil_claims"),
        vehicle_years: vehicleYears,
        claims_smoother: sum("claims_smoother"),
        total_claims_cost: round(sum("total_claims_cost")),
        revised_claims_cost: round(revisedCost),
        overall_inflated_claims_cost: round(inflatedCost),
        overall_claims_frequency: vehicleYears ? round(sum("total_claims") / vehicleYears, 4) : 0,
        overall_revised_claims_frequency: vehicleYears ? round(sum("revised_claims") / vehicleYears, 4) : 0,
      },
      override_ccpv: request.override_ccpv_input > 0 ? request.override_ccpv_input : null,
      uninflated_variant: variant("Uninflated", overallCcpv),
      inflated_variant: variant("Inflated", overallInflatedCcpv),
      override_variant: variant(request.override_ccpv_input > 0 ? "Override" : "Inflated (used)", overrideCcpv),
    },
    rpv_apportionment: {
      base_rpv: baseRpv,
      categories,
      target_premium: round(required, 0),
      advisory_total_premium: advisory,
      rate_adequacy: required ? round(advisory / required, 3) : 1,
      vehicles_on_comp: vehicles.filter((v) => v.cover === "COMP").length,
      vehicles_on_cover_excl_luft: vehicles.filter((v) => v.cover !== "LUFT").length,
    },
    invoice: {
      calculated_gwp: advisory,
      commercial_discount_percentage: request.commercial_discount_percentage,
      commercial_discount_amount: discount,
      discounted_gwp: discounted,
      ipt_percentage: request.ipt_percentage,
      ipt_amount: ipt,
      total_payable: round(discounted + ipt),
      required_premium: round(required, 0),
      rate_adequacy: required ? round(discounted / required, 3) : 1,
    },
  };
}

// --- VRI report ---------------------------------------------------------------------------------------

/** `£1,234.56`, the live report sections' number format. */
const gbp = (n: number | null | undefined) =>
  `£${(n ?? 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * The figures a VRI report is built from: a rating calculation, plus the claims periods behind it.
 * Like the live API, the report's `structured_summary` is built again from these on every read.
 */
export interface VriInput {
  /** The rating calculation behind the report (live `fleet_rating_calculation_id`); null when none ran. */
  calculationId?: string | null;
  submission: DbSubmission;
  rating: RatingResult | null;
  vehicleCount: number;
  documentNames: string[];
  claims5yr: number;
  /** The claims experience periods the rating used (entered by hand, or read from the documents). */
  periods?: ClaimsExperiencePeriodCreateRequest[];
  /** True when the vehicles and periods were read from the documents (the live analysis's extraction). */
  extracted?: boolean;
}

/** A number from a submission id, so the demo figures for one submission are the same on every run. */
function seedOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 100_003;
  return h;
}

const TRADING_ADDRESSES = [
  "Unit 4, Lowfield Business Park, Leeds LS11 5RT",
  "Depot 2, Kingsway Industrial Estate, Derby DE22 3FY",
  "Riverside Yard, Ferry Lane, Gloucester GL2 5EH",
  "Hangar 7, Airfield Way, Doncaster DN9 3RH",
];
const CONTACTS = ["Sarah Whitfield (Transport Manager)", "Mark Ellison (Operations Director)", "Priya Kaur (Fleet Manager)", "Tom Hargreaves (Managing Director)"];

/**
 * What the analysis reads from a document-path submission (the live API extracts the Vehicle
 * Schedule and Confirmed Claims Experience from the documents, then rates them). A made-up fleet
 * and four years of claims experience, the same every time for one submission.
 */
export function demoExtractedFleet(submissionId: string, now = Date.now()): { vehicles: VehicleCreateRequest[]; periods: ClaimsExperiencePeriodCreateRequest[] } {
  const seed = seedOf(submissionId);
  const mix: [string, string, number, string, string][] = [
    ["44T", "COMP", 4 + (seed % 6), "DAF", "XF"],
    ["18T", "COMP", 2 + (seed % 4), "Scania", "P280"],
    ["7.5T", "COMP", 1 + (seed % 3), "Iveco", "Eurocargo"],
    ["3.5T", "TPFT", 2 + ((seed >> 2) % 4), "Ford", "Transit"],
  ];
  const vehicles: VehicleCreateRequest[] = [];
  let reg = 11 + (seed % 60);
  for (const [vehicle_type, cover, count, make, model] of mix)
    for (let i = 0; i < count; i += 1)
      vehicles.push({ vehicle_type, cover, vehicle_make: make, vehicle_model: model, registration_number: `${make.slice(0, 2).toUpperCase()}${reg++} ${["KXP", "LMV", "BDZ", "RTN"][i % 4]}`, vin: null, first_date_on_cover: null, last_date_on_cover: null });
  const fleet = vehicles.length;
  const lastYear = new Date(now).getFullYear() - 1;
  // Shaped like the live worked example (Friend Haulage Ltd: AD 6,600 / F&T 2,500 / TP 132,865), scaled to the fleet.
  const periods = [3, 2, 1, 0].map((back, i) => {
    const year = lastYear - back;
    const vehicleYears = round(fleet * (0.9 + ((seed >> i) % 3) * 0.05), 2);
    const claims = 2 + ((seed >> (i + 1)) % 5);
    const ws = (seed >> i) % 2;
    const scale = fleet / 15;
    const outstanding = back === 0 ? round(3_500 * scale, 0) : 0;
    return {
      policy_period_start: `${year}-05-21`,
      policy_period_end: `${year + 1}-05-19`,
      accounting_year: year,
      vehicle_years: vehicleYears,
      total_number_of_claims: claims,
      number_of_ws_and_nil_claims: ws,
      amount_claims_paid_ad: round((4_200 + ((seed >> i) % 7) * 650) * scale, 0),
      amount_claims_paid_ft: i % 2 ? round(2_500 * scale, 0) : 0,
      amount_claims_paid_tp: round((5_800 + ((seed >> (i + 2)) % 9) * 900) * scale, 0),
      count_claims_outstanding: outstanding ? 1 : 0,
      amount_claims_outstanding_ad: outstanding,
      amount_claims_outstanding_ft: 0,
      amount_claims_outstanding_tp: 0,
      claims_smoother: 0,
      excess_ad: 500,
      excess_ft: 500,
      excess_ws: 100,
      inflation_percentage: 7.5,
      include: true,
    };
  });
  return { vehicles, periods };
}

/** The rating inputs the live analysis uses when it rates a fleet read from documents: no discount, 12% IPT. */
export const DOCUMENT_RATING_REQUEST: FleetRatingCalculationRequest = { override_ccpv_input: 0, commercial_discount_percentage: 0, ipt_percentage: 0.12, number_of_vehicles_on_cce: null };

/**
 * The live fleet fact finder's 47 items (its "Motor Fleet Factfinder (Haulage)" checklist), item
 * for item, so the report's Fact-Finder Compliance Checklist lists what the live one lists. Which
 * items are complete is made up per submission.
 */
const FLEET_FACT_FINDER_TEMPLATE = "Motor Fleet Factfinder (Haulage)";
const FLEET_FACT_FINDER_ITEMS = [
  "Client Business Details (Name, Industry, Trading History)",
  "Legal Entity Type, Company Registration Number & VAT Status",
  "Director Bankruptcy or Disqualification History",
  "Fleet Size & Operating Geography",
  "Vehicle Schedule — Registration, Make, Model, VIN",
  "Vehicle Schedule — Vehicle Type & Cover per Vehicle",
  "Vehicle Schedule — First/Last Date on Cover",
  "Special Type/High-Value Vehicle Disclosure (incl. Security Details)",
  "Privately-Owned Vehicles Used for Company Business",
  "High-Value Private Cars (£100,000+) & S5 Thatcham Tracker Fitment",
  "Trailer Fleet — Count, Values & Types",
  "Trailer Security — Detached/Unattended Cover Arrangements",
  "Customer-Owned Trailers Held in Custody or Control",
  "Accumulation Risk — Maximum Aggregate Values by Vehicle/Trailer Category",
  "Vehicle Security — Alarms, Immobilisers & Other Measures",
  "Plant/Lifting Equipment Attached to Vehicles or Trailers",
  "Current Policy History — Fleet-Rated Duration, Cover Type & Excess",
  "Operator's Licence — Type, Number & Vehicles/Trailers Covered",
  "Operator's Licence — Held in the Same Name as the Insured",
  "Operator's Licence — Number & Location of Operating Centres",
  "Operator's Licence — DVSA Compliance Score & Any Offences/Public Inquiry History",
  "S-Marked or Immediate Prohibitions in the Past 12 Months",
  "Non-Employee Driving Permission (Cars/Sub-7.5T/Over-7.5T)",
  "In-House Transport Manager or Equivalent",
  "Vehicle Maintenance & Defect-Reporting Procedure",
  "Tachograph Analysis, FORS Accreditation & Camera/Telematics Systems",
  "Driver Headcount & Age Profile (Under-25/Over-70 Detail)",
  "Driver Turnover in the Past 12 Months",
  "Driver Licence Checks, Points & Convictions",
  "Driver Training, Foreign Drivers & Agency Driver Use",
  "Driver Pre-Employment Checks (References, Application Form & Assessment)",
  "Post-Accident Review Process & Driver Accident History Records",
  "Driver Medical Fitness (DVLA-Notifiable Conditions, Eyesight & Health Screening)",
  "Driver Mobile Phone/Handheld Device Policy & Pay Structure",
  "Hazardous Locations (Airside/Power Station/Track-Side Deliveries)",
  "Goods Carried — Ownership (Driver's/Customer's/Mixed)",
  "Hazardous Goods Carried — UN Class, % of Annual Turnover & ADR-Trained Drivers/DGSA",
  "International Travel Exposure (EU/Non-EU Days Abroad)",
  "At Least One Full 12-Month Claims Experience (CCE) Period",
  "CCE — Vehicle-Years Exposure Figures",
  "CCE — Claims Paid, Split by Cover (AD/FT/TP)",
  "CCE — Claims Outstanding, Split by Cover (AD/FT/TP)",
  "CCE — Inflation Percentage per Accounting Year",
  "Claims Listing — Per-Claim Loss Type & Liability",
  "Claims Listing — Per-Claim Driver & Registration",
  "Claims Listing — Per-Claim Status (Open/Closed) & Financials",
  "Previous Insurer Confirmation",
] as const;

/** Live's note on every item the rating engine's own inputs can't show (manual entry, no documents). */
const MANUAL_ENTRY_CHECKLIST_NOTE =
  "Not captured by the manually-entered Vehicle Schedule/CCE rating data — this completeness check only inspects the calculation's own inputs; no supporting documents were provided to verify it from.";

type ChecklistEntry = { item: string; status: "complete" | "missing"; notes: string | null };

/** Live `_manual_entry_fact_finder_checklist`: only four items can be checked from the rating inputs. */
function manualEntryChecklist(periods: ClaimsExperiencePeriodCreateRequest[], vehicleCount: number): NonNullable<StructuredSummary["fact_finder_checklist"]> {
  const checks: Record<string, boolean> = {
    "At Least One Full 12-Month Claims Experience (CCE) Period": periods.length > 0,
    "CCE — Vehicle-Years Exposure Figures": periods.some((p) => p.vehicle_years > 0),
    "CCE — Inflation Percentage per Accounting Year": periods.some((p) => p.inflation_percentage !== 0),
    "Vehicle Schedule — Vehicle Type & Cover per Vehicle": vehicleCount > 0,
  };
  const items: ChecklistEntry[] = FLEET_FACT_FINDER_ITEMS.map((item) =>
    checks[item] ? { item, status: "complete", notes: null } : { item, status: "missing", notes: MANUAL_ENTRY_CHECKLIST_NOTE },
  );
  const complete = items.filter((i) => i.status === "complete").length;
  return {
    template_name: FLEET_FACT_FINDER_TEMPLATE,
    items,
    summary_statement: `${complete}/${items.length} fact-finder items confirmed complete from the manually-entered rating data alone; the rest require supporting documents or a fuller submission record to verify.`,
  };
}

/**
 * The document path's checklist, as the live narrative call returns it: one entry per item, each
 * complete (with the evidence found) or missing. What the made-up documents "show" follows the
 * extracted fleet and claims experience, plus a few answers that vary by submission.
 */
function documentChecklist(input: VriInput, seed: number, claimsListing: number): NonNullable<StructuredSummary["fact_finder_checklist"]> {
  const periods = input.periods ?? [];
  const years = periods.map((p) => p.accounting_year);
  const span = years.length ? `${Math.min(...years)} to ${Math.max(...years)}` : "";
  const outstanding = periods.some((p) => p.count_claims_outstanding > 0);
  const evidence: Record<string, string | null> = {
    "Client Business Details (Name, Industry, Trading History)": "Named on the fleet presentation; general haulage.",
    "Legal Entity Type, Company Registration Number & VAT Status": input.submission.insured_company_number ? "Limited company, number given; VAT registered." : "Limited company, VAT registered; number to confirm.",
    "Director Bankruptcy or Disqualification History": "None declared.",
    "Fleet Size & Operating Geography": `${input.vehicleCount} vehicles, UK operations.`,
    "Vehicle Schedule — Registration, Make, Model, VIN": "Registrations, makes and models listed; no VINs.",
    "Vehicle Schedule — Vehicle Type & Cover per Vehicle": `Type and cover given for all ${input.vehicleCount} vehicles.`,
    "Current Policy History — Fleet-Rated Duration, Cover Type & Excess": seed % 2 ? "Fleet-rated for six years; £500 AD excess." : null,
    "Operator's Licence — Type, Number & Vehicles/Trailers Covered": seed % 3 ? "Standard national licence, number given." : null,
    "Operator's Licence — Held in the Same Name as the Insured": seed % 3 ? "Same name as the insured." : null,
    "In-House Transport Manager or Equivalent": "Full-time transport manager named.",
    "Tachograph Analysis, FORS Accreditation & Camera/Telematics Systems": seed % 4 ? "FORS Silver; forward-facing cameras on HGVs." : null,
    "At Least One Full 12-Month Claims Experience (CCE) Period": periods.length ? `${periods.length} periods, ${span}.` : null,
    "CCE — Vehicle-Years Exposure Figures": periods.length ? "Vehicle-years given for every period." : null,
    "CCE — Claims Paid, Split by Cover (AD/FT/TP)": periods.length ? "Paid amounts split by AD, F&T and TP." : null,
    "CCE — Claims Outstanding, Split by Cover (AD/FT/TP)": periods.length ? (outstanding ? "One open AD claim reserved." : "No claims outstanding.") : null,
    "CCE — Inflation Percentage per Accounting Year": periods.length ? `${periods[0].inflation_percentage}% a year applied.` : null,
    "Claims Listing — Per-Claim Loss Type & Liability": claimsListing ? `${claimsListing} claims listed with loss type and fault.` : null,
    "Claims Listing — Per-Claim Status (Open/Closed) & Financials": claimsListing ? "Status, paid and reserve given per claim." : null,
    "Previous Insurer Confirmation": periods.length ? "Current insurer named on the CCE." : null,
  };
  const items: ChecklistEntry[] = FLEET_FACT_FINDER_ITEMS.map((item) => {
    const found = evidence[item];
    return found ? { item, status: "complete", notes: found } : { item, status: "missing", notes: "Not stated in the documents." };
  });
  const complete = items.filter((i) => i.status === "complete").length;
  return {
    template_name: FLEET_FACT_FINDER_TEMPLATE,
    items,
    summary_statement: `${complete} of ${items.length} items complete; a follow-up information request is needed.`,
  };
}

/** Live `_build_key_rating_factors`: the fleet mix and the claims count, nothing else. */
function keyRatingFactors(rating: RatingResult | null): string[] {
  const factors: string[] = [];
  const occupied = (rating?.rpv_apportionment.categories ?? []).filter((c) => (c.count ?? 0) > 0);
  if (occupied.length) {
    const total = occupied.reduce((t, c) => t + (c.count ?? 0), 0);
    factors.push(`Fleet size and vehicle category mix (${total} vehicles: ${occupied.map((c) => `${c.vehicle_type} x${c.count}`).join(", ")})`);
  }
  const periods = rating?.fleet_rating.periods ?? [];
  if (periods.length) {
    const claims = periods.reduce((t, p) => t + (p.total_claims ?? 0), 0);
    factors.push(`Claims history: ${claims} claim(s) across ${periods.length} Confirmed Claims Experience period(s)`);
  }
  return factors;
}

/**
 * The report's `structured_summary`, shaped like the live fleet result
 * (`run_fleet_analysis` + the narrative call + `_enrich_with_fleet_rating`):
 * - **from documents:** the extracted company details and row counts, the narrative (coverage
 *   issues, risk findings, next steps, the 47-item checklist), the rating and key rating factors;
 * - **from the fleet rating engine:** only the rating, key rating factors and a checklist of what
 *   the rating inputs show (live has no documents to read there).
 * Neither path has a `decision`, `pricing` or `claims` block: live fleet reports don't either.
 */
export function vriSummary(input: VriInput): StructuredSummary {
  const { submission, rating } = input;
  const periods = input.periods ?? [];
  const rated = rating ? { fleet_rating: rating.fleet_rating, rpv_apportionment: rating.rpv_apportionment, invoice: rating.invoice } : { fleet_rating: null, rpv_apportionment: null, invoice: null };
  const calculation = { fleet_rating_calculation_id: rating ? (input.calculationId ?? "calculation") : null };

  if (!input.extracted) {
    return {
      ...calculation,
      fact_finder_checklist: manualEntryChecklist(periods, input.vehicleCount),
      ...rated,
      key_rating_factors: keyRatingFactors(rating),
    } as StructuredSummary;
  }

  const seed = seedOf(submission.id);
  const name = submission.insured_company_name ?? null;
  const claims = periods.reduce((t, p) => t + p.total_number_of_claims, 0);
  const vehicleYears = periods.reduce((t, p) => t + p.vehicle_years, 0);
  // Above about 0.3 claims a vehicle a year, fleet insurers start to load (a demo threshold).
  const highClaims = vehicleYears ? claims / vehicleYears > 0.3 : false;
  const totalCost = periods.reduce((t, p) => t + claimsCost(p), 0);
  const tpShare = totalCost ? periods.reduce((t, p) => t + p.amount_claims_paid_tp + p.amount_claims_outstanding_tp, 0) / totalCost : 0;
  const categories = rating?.rpv_apportionment.categories ?? [];
  const vans = categories.filter((c) => c.cover === "TPFT").reduce((t, c) => t + (c.count ?? 0), 0);
  const hgvs = categories.filter((c) => c.vehicle_type === "44T" || c.vehicle_type === "18T").reduce((t, c) => t + (c.count ?? 0), 0);
  const outstanding = periods.some((p) => p.count_claims_outstanding > 0);
  const claimsListing = claims;
  const dvsaKnown = seed % 3 !== 0;

  return {
    company_details: {
      company_name: name,
      trading_address: TRADING_ADDRESSES[seed % TRADING_ADDRESSES.length],
      business_entity_type: "Private limited company",
      business_trade: "Road haulage and distribution",
      business_type: "General haulage",
      company_registration_number: submission.insured_company_number,
      business_established_date: String(1988 + (seed % 30)),
      director_bankruptcy_history: "None declared",
      company_website: null,
      contact_name: CONTACTS[seed % CONTACTS.length],
      contact_email: null,
      vat_registered: "Yes",
    },
    vehicles_extracted: input.vehicleCount,
    claims_experience_periods_extracted: periods.length,
    claims_listing_entries_extracted: claimsListing,
    extraction_notes: null,
    ...calculation,
    coverage_issues: [
      ...(vans ? [`${vans} vans are on Third Party, Fire & Theft only; confirm this is intended.`] : []),
      ...(outstanding ? ["One accidental damage claim is still open; confirm the reserve."] : []),
      "Goods in transit and trailer cover are not mentioned in the documents.",
    ],
    risk_findings: [
      highClaims
        ? { category: "Claims Frequency", severity: "warning", title: "Claims frequency above the norm for this fleet size", rationale: `${claims} claims across ${round(vehicleYears, 1)} vehicle-years in the claims experience.`, rating: "Moderate Risk" }
        : { category: "Claims Frequency", severity: "success", title: "Claims frequency in line with fleet size", rationale: `${claims} claims across ${round(vehicleYears, 1)} vehicle-years in the claims experience.`, rating: "Good" },
      tpShare > 0.5
        ? { category: "Third Party Exposure", severity: "warning", title: "Third party costs drive the claims cost", rationale: `Third party claims are ${Math.round(tpShare * 100)}% of the total claims cost.`, rating: "Moderate Risk" }
        : { category: "Third Party Exposure", severity: "success", title: "Claims cost spread across covers", rationale: `Third party claims are ${Math.round(tpShare * 100)}% of the total claims cost.`, rating: "Acceptable" },
      { category: "Fleet Composition & Vehicle Mix", severity: "success", title: "Fleet weighted to heavy goods vehicles", rationale: `${hgvs} of ${input.vehicleCount} vehicles are 18T or 44T.`, rating: "Acceptable" },
      dvsaKnown
        ? { category: "Operator Compliance", severity: "success", title: "Operator's licence held in the insured's name", rationale: "Standard national licence with a full-time transport manager.", rating: "Good" }
        : { category: "Operator Compliance", severity: "warning", title: "DVSA compliance score not stated", rationale: "The documents give no OCRS score or prohibition history.", rating: null },
      { category: "Driver Risk Profile", severity: "warning", title: "No driver details supplied", rationale: "The documents have no driver list, ages or convictions.", rating: null },
    ],
    next_steps: {
      broker: [
        "Send the named driver list with ages, licence points and convictions.",
        ...(dvsaKnown ? [] : ["Confirm the DVSA compliance score and any prohibitions in the last 12 months."]),
        "Confirm whether goods in transit and trailer cover are needed.",
      ],
      underwriter: [
        ...(outstanding ? ["Check the open accidental damage reserve with the current insurer."] : []),
        "Review the claims trend before approaching insurers.",
      ],
    },
    fact_finder_checklist: documentChecklist(input, seed, claimsListing),
    ...rated,
    key_rating_factors: keyRatingFactors(rating),
  } as StructuredSummary;
}

// --- The report's three editable sections, written the way the live API renders them ---------------

const kvTable = (rows: [string, string | number | null | undefined][]) =>
  `| Field | Value |\n|---|---|\n${rows.map(([label, value]) => `| ${label} | ${value ?? "—"} |`).join("\n")}`;

/** Live `_render_fleet_rating_summary`: the calculation trail, step by step. */
function fleetSummaryMarkdown(summary: StructuredSummary): string {
  const s = summary as StructuredSummary & Record<string, unknown>;
  const parts: string[] = [
    `## Fleet Submission — Extracted Data\n\n${kvTable([
      ["Vehicles Extracted", s.vehicles_extracted as number | undefined],
      ["Claims Experience Periods Extracted", s.claims_experience_periods_extracted as number | undefined],
      ["Claims Listing Entries Extracted", s.claims_listing_entries_extracted as number | undefined],
    ])}`,
  ];
  if (!s.fleet_rating_calculation_id)
    parts.push("## Rating\n\nNo premium has been calculated yet — a Confirmed Claims Experience (CCE) document with at least one 12-month period is required before the rating engine can run. Upload one and retry the analysis.");
  const fleet = summary.fleet_rating;
  if (fleet?.periods?.length)
    parts.push(
      "## Fleet Rating — Claims Experience by Period\n\n| Year | Vehicle-Years | Claims | Revised Claims | Claims Cost | Smoother | Revised Cost | Revised CCPV | Inflated Revised CCPV | Included |\n|---|---|---|---|---|---|---|---|---|---|\n" +
        fleet.periods
          .map((p) => `| ${p.accounting_year} | ${p.vehicle_years} | ${p.total_claims} | ${p.revised_claims} | ${gbp(p.total_claims_cost)} | ${gbp(p.claims_smoother)} | ${gbp(p.revised_claims_cost)} | ${gbp(p.revised_ccpv)} | ${gbp(p.inflated_revised_ccpv)} | ${p.include ? "Yes" : "No"} |`)
          .join("\n"),
    );
  if (fleet) {
    const variants = [fleet.uninflated_variant, fleet.inflated_variant, fleet.override_variant].filter((v) => v != null);
    if (variants.length)
      parts.push(
        "### Required Premium Variants\n\n| Variant | CCPV | Vehicle Count | Rate Required (excl. IPT) |\n|---|---|---|---|\n" +
          variants.map((v) => `| ${v.label} | ${gbp(v.ccpv)} | ${v.vehicle_count} | ${gbp(v.rate_required_excl_ipt)} |`).join("\n") +
          (fleet.override_ccpv != null ? `\n\n**Override CCPV used: ${gbp(fleet.override_ccpv)}**` : ""),
      );
  }
  const rpv = summary.rpv_apportionment;
  const occupied = (rpv?.categories ?? []).filter((c) => (c.count ?? 0) > 0);
  if (rpv && occupied.length) {
    const base = Object.entries(rpv.base_rpv ?? {});
    parts.push(
      "## Rate Per Vehicle (RPV) Apportionment\n\n| Vehicle Type | Cover | Count | Rate Per Vehicle | Category Premium |\n|---|---|---|---|---|\n" +
        occupied.map((c) => `| ${c.vehicle_type} | ${c.cover} | ${c.count} | ${gbp(c.rate_per_vehicle)} | ${gbp(c.category_premium)} |`).join("\n") +
        `\n\n${kvTable([
          ["Target Premium", rpv.target_premium != null ? gbp(rpv.target_premium) : null],
          ["Advisory Total Premium", rpv.advisory_total_premium != null ? gbp(rpv.advisory_total_premium) : null],
          ["Rate Adequacy", rpv.rate_adequacy != null ? `${(rpv.rate_adequacy * 100).toFixed(1)}%` : null],
        ])}` +
        (base.length ? `\n\n**Base RPV per cover**\n\n| Cover | Base RPV |\n|---|---|\n${base.map(([cover, rate]) => `| ${cover} | ${gbp(rate)} |`).join("\n")}` : ""),
    );
  }
  const invoice = summary.invoice;
  if (invoice)
    parts.push(
      `## Invoice\n\n${kvTable([
        ["Calculated GWP", gbp(invoice.calculated_gwp)],
        [`Commercial Discount (${((invoice.commercial_discount_percentage ?? 0) * 100).toFixed(1)}%)`, `-${gbp(invoice.commercial_discount_amount)}`],
        ["Discounted GWP", gbp(invoice.discounted_gwp)],
        [`IPT (${((invoice.ipt_percentage ?? 0) * 100).toFixed(1)}%)`, `+${gbp(invoice.ipt_amount)}`],
        ["Total Payable", gbp(invoice.total_payable)],
        ["Rate Adequacy (Discounted GWP / Required Premium)", invoice.rate_adequacy != null ? `${(invoice.rate_adequacy * 100).toFixed(1)}%` : null],
      ])}`,
    );
  const factors = summary.key_rating_factors ?? [];
  if (factors.length) parts.push(`## Key Rating Factors Considered\n\n${factors.map((f) => `- ${f}`).join("\n")}`);
  return parts.join("\n\n");
}

/** Live `_render_compliance_assessment`: coverage issues, the checklist, then the risk findings. */
function complianceMarkdown(summary: StructuredSummary): string {
  const parts: string[] = [];
  const issues = summary.coverage_issues ?? [];
  if (issues.length) parts.push(`## Coverage Issues\n\n${issues.map((i) => `- ⚠ ${i}`).join("\n")}`);
  const checklist = summary.fact_finder_checklist;
  if (checklist?.items?.length) {
    const rows = checklist.items.map((e) => `| ${e.status === "complete" ? "✅ Complete" : "❌ Missing"} | ${e.item ?? "—"} | ${e.notes || "—"} |`).join("\n");
    parts.push(`### Fact-Finder Compliance Checklist — ${checklist.template_name || "Fact-Finder Template"}\n\n| Status | Item | Notes |\n|---|---|---|\n${rows}`);
    if (checklist.summary_statement) parts.push(checklist.summary_statement);
  }
  const findings = summary.risk_findings ?? [];
  if (findings.length) {
    const marker: Record<string, string> = { success: "✅", warning: "⚠", critical: "🔴" };
    const cards = findings.map((f) => {
      const category = f.category || "General";
      return [`- ${marker[f.severity ?? ""] ?? "•"} **${category}: ${f.title || category}**`, ...(f.rationale ? [`  ${f.rationale}`] : []), ...(f.rating ? [`  Rating: ${f.rating}`] : [])].join("\n");
    });
    parts.push(`## Risk Findings\n\n${cards.join("\n\n")}`);
  }
  return parts.join("\n\n");
}

/** Live `_render_recommendations`: the next steps, split by who does them. */
function recommendationsMarkdown(summary: StructuredSummary): string {
  const groups = [
    ["For Broker / Policyholder", summary.next_steps?.broker ?? []],
    ["For the Placement Desk", summary.next_steps?.underwriter ?? []],
  ] as const;
  const blocks = groups.filter(([, steps]) => steps.length).map(([heading, steps]) => `### ${heading}\n\n${steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}`);
  return blocks.length ? `## Recommended Next Steps\n\n${blocks.join("\n\n")}` : "";
}

/**
 * The report's three sections, as live creates them (`ReportingService._create_report`): Summary
 * (the rating trail), Compliance Assessment and Recommendations. A section with nothing in it (the
 * rating engine path's Recommendations) is created empty, as live does.
 */
export function vriSections(input: VriInput, newId: () => string): DbReportSection[] {
  const summary = vriSummary(input);
  const section = (section_type: ReportSectionType, display_order: number, content: string): DbReportSection => ({
    id: newId(),
    section_type,
    content,
    display_order,
    is_ai_generated: Boolean(content),
  });
  return [
    section("summary", 0, fleetSummaryMarkdown(summary)),
    section("compliance_assessment", 1, complianceMarkdown(summary)),
    section("recommendations", 2, recommendationsMarkdown(summary)),
  ];
}

// --- Demo submissions -------------------------------------------------------------------------------

export interface DeskPeople {
  roger: string;
  james: string;
  daniel: string;
}

const DAY = 24 * 60 * 60 * 1000;

function cce(year: number, vehicleYears: number, claims: number, ws: number, paid: [number, number, number], outstanding: [number, number, number] = [0, 0, 0]): ClaimsExperiencePeriodCreateRequest {
  return {
    policy_period_start: `${year}-04-01`,
    policy_period_end: `${year + 1}-03-31`,
    accounting_year: year,
    vehicle_years: vehicleYears,
    total_number_of_claims: claims,
    number_of_ws_and_nil_claims: ws,
    amount_claims_paid_ad: paid[0],
    amount_claims_paid_ft: paid[1],
    amount_claims_paid_tp: paid[2],
    count_claims_outstanding: outstanding.some(Boolean) ? 1 : 0,
    amount_claims_outstanding_ad: outstanding[0],
    amount_claims_outstanding_ft: outstanding[1],
    amount_claims_outstanding_tp: outstanding[2],
    claims_smoother: 0,
    excess_ad: 500,
    excess_ft: 500,
    excess_ws: 100,
    inflation_percentage: 5,
    include: true,
  };
}

/** Four demo submissions at different stages, so the desk inbox has something in it. */
export function seedPlacementDesk(nowMs: number, people: DeskPeople, newId: () => string, companyId: string): PlacementDeskDb {
  const db = emptyPlacementDesk();
  const at = (daysAgo: number) => new Date(nowMs - daysAgo * DAY).toISOString();
  const doc = (submissionId: string, filename: string, daysAgo: number, by: string, size = 240_000) =>
    db.documents.push({ id: newId(), submission_id: submissionId, filename, content_type: filename.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size_bytes: size, uploaded_at: at(daysAgo), uploaded_by: by, comment_id: null });
  const event = (submissionId: string, daysAgo: number, label: string, actor: string | null, action = "update", resource = "submission") =>
    db.events.push({ id: newId(), submission_id: submissionId, at: at(daysAgo), label, actor_id: actor, action, resource_type: resource });
  const submission = (fields: Partial<DbSubmission> & Pick<DbSubmission, "insured_company_name" | "broker_id">, daysAgo: number): DbSubmission => {
    const s: DbSubmission = {
      id: newId(),
      product_line: "haulage_fleet",
      insured_company_number: null,
      notes: null,
      status: "submitted",
      created_by: fields.broker_id,
      company_id: companyId,
      created_at: at(daysAgo),
      updated_at: at(daysAgo),
      risk_scoring_required: true,
      vri_unlocked_at: null,
      archived_at: null,
      ...fields,
    };
    db.submissions.push(s);
    event(s.id, daysAgo, "Submission created", s.created_by, "create");
    return s;
  };

  // 1. Ridgeway Transport: rated on the fleet rating engine, VRI published back to the broker.
  const ridgeway = submission({ insured_company_name: "Ridgeway Transport Ltd", insured_company_number: "08812345", broker_id: people.roger, status: "published", vri_unlocked_at: at(4) }, 9);
  const types: [string, string, number][] = [["44T", "COMP", 8], ["18T", "COMP", 6], ["7.5T", "COMP", 4], ["3.5T", "TPFT", 6]];
  let reg = 10;
  for (const [vehicle_type, cover, count] of types)
    for (let i = 0; i < count; i += 1)
      db.vehicles.push({ id: newId(), submission_id: ridgeway.id, vehicle_type, cover, vehicle_make: vehicle_type === "3.5T" ? "Ford" : "DAF", vehicle_model: vehicle_type === "3.5T" ? "Transit" : "XF", registration_number: `RT${reg++} KXP`, vin: null, first_date_on_cover: null, last_date_on_cover: null });
  const periods = [cce(2021, 22, 7, 2, [18_400, 2_100, 9_800]), cce(2022, 23, 6, 1, [16_900, 0, 12_300]), cce(2023, 24, 9, 3, [21_700, 3_400, 8_900]), cce(2024, 24, 5, 1, [12_600, 0, 6_400], [4_000, 0, 0])];
  for (const p of periods) db.claimsPeriods.push({ ...p, id: newId(), submission_id: ridgeway.id });
  const request: FleetRatingCalculationRequest = { override_ccpv_input: 0, commercial_discount_percentage: 0.05, ipt_percentage: 0.12, number_of_vehicles_on_cce: null };
  const rating = rate(db.vehicles.filter((v) => v.submission_id === ridgeway.id), periods, request, nowMs);
  const calcAnalysis: DbAnalysis = { id: newId(), review_id: newId(), submission_id: ridgeway.id, provider: "bedrock", kind: "rating", calculation_id: null, started_at: at(5), ready_at: at(5), review_status: "selected_for_report", selected_at: at(4) };
  const calc: DbCalculation = { id: newId(), submission_id: ridgeway.id, calculated_at: at(5), calculated_by: people.daniel, inputs_snapshot: { ...request }, result_snapshot: rating, ai_review_id: calcAnalysis.review_id };
  calcAnalysis.calculation_id = calc.id;
  db.analyses.push(calcAnalysis);
  db.calculations.push(calc);
  const ridgewayInput: VriInput = { submission: ridgeway, calculationId: calc.id, rating, vehicleCount: 24, documentNames: [], claims5yr: 27, periods };
  db.reports.push({ id: newId(), submission_id: ridgeway.id, created_from_ai_review_id: calcAnalysis.review_id, status: "published", current_version_number: 1, published_version_number: 1, provider: "bedrock", sections: vriSections(ridgewayInput, newId), structured_summary: vriSummary(ridgewayInput), created_at: at(4), updated_at: at(3) });
  event(ridgeway.id, 5, "Rated on the fleet rating engine", people.daniel, "calculate", "fleet_rating_calculation");
  event(ridgeway.id, 3, "VRI report published", people.daniel, "publish", "report");

  // 2. Kestrel Cold Chain: documents in, waiting on the desk's risk scoring.
  const kestrel = submission({ insured_company_name: "Kestrel Cold Chain Ltd", broker_id: people.james }, 3);
  doc(kestrel.id, "Kestrel Cold Chain - vehicle schedule.pdf", 3, people.james);
  doc(kestrel.id, "Kestrel Cold Chain - completed fact finder.pdf", 3, people.james);
  doc(kestrel.id, "Kestrel Cold Chain - claims experience 2021-2025.pdf", 3, people.james);
  event(kestrel.id, 3, "3 documents uploaded", people.james, "upload", "document");

  // 3. Severn Valley Logistics: just arrived.
  const severn = submission({ insured_company_name: "Severn Valley Logistics Ltd", broker_id: people.roger }, 0.2);
  doc(severn.id, "Severn Valley Logistics - fleet presentation.pdf", 0.2, people.roger);
  doc(severn.id, "Severn Valley Logistics - fact finder.docx", 0.2, people.roger, 96_000);
  event(severn.id, 0.2, "2 documents uploaded", people.roger, "upload", "document");

  // 4. Pennine Storage: the desk asked the broker for more documents.
  const pennine = submission({ insured_company_name: "Pennine Storage & Distribution Ltd", broker_id: people.james, status: "documents_pending" }, 6);
  doc(pennine.id, "Pennine Storage - vehicle schedule.pdf", 6, people.james);
  db.comments.push({ id: newId(), submission_id: pennine.id, author_id: people.daniel, comment: "Please send the last five years' confirmed claims experience from the current insurer.", comment_type: "additional_documents_request", responds_to_comment_id: null, created_at: at(4) });
  event(pennine.id, 4, "More documents requested", people.daniel, "request_documents", "submission_comment");

  return db;
}
