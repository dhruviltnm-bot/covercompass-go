import type { AccessArea, AccessMap, FirmType, UserKind } from "@/lib/access";
import type { components, paths } from "@/api/generated/types";

/**
 * `src/api/generated/types.ts` is now the real `openapi-typescript` output (regenerated
 * 2026-07-29 — see PROGRESS.md), replacing this session's earlier hand-authored stand-in. This
 * file is the thin alias layer CLAUDE.md §6 describes ("Types come from the generated file...
 * import and, where useful, compose from the generated types") — the rest of the app imports
 * domain types from here, never directly from `api/generated/types`.
 *
 * One deliberate adjustment: `docs/architecture/openapi-phase1.yaml` marks almost no object
 * properties as `required`, so openapi-typescript generates nearly every field as optional
 * (`field?: T`) even though a successfully-returned resource always has them populated in
 * practice (confirmed against the demo guide's own example JSON for every schema below — the
 * ADR-0004 update changed *who* can call these endpoints, not the response shapes themselves).
 * Rather than scatter `?? fallback`/optional-chaining across every component that reads one of
 * these objects, `DeepRequired` strips the optionality once, here, for response types only —
 * this is a compile-time assumption about realistic backend behaviour, not a runtime validation
 * layer (out of scope for this POC). Request types (the *CreateRequest/*UpdateRequest shapes we
 * send) are deliberately left as the raw generated type, since their optionality is real and
 * meaningful. If a real response is ever missing one of these fields, this assumption is the
 * first place to check.
 */
type DeepRequired<T> = T extends (infer U)[]
  ? DeepRequired<U>[]
  : T extends object
    ? { [K in keyof T]-?: DeepRequired<T[K]> }
    : T;

type Schemas = components["schemas"];

// --- Enums (no optionality concerns) ------------------------------------------------------

export type Role = Schemas["Role"];
export type SubmissionStatus = Schemas["SubmissionStatus"];
export type ApprovalStatus = Schemas["ApprovalStatus"];
export type ProductLine = Schemas["ProductLine"];
export type AIProvider = Schemas["AIProvider"];
export type InvitationStatus = Schemas["InvitationStatus"];
export type SupportedContentType = Schemas["SupportedContentType"];
export type VirusScanStatus = NonNullable<Schemas["DocumentVersion"]["virus_scan_status"]>;
export type ReportStatus = NonNullable<Schemas["Report"]["status"]>;
export type AIReviewStatus = NonNullable<Schemas["AIReview"]["status"]>;
export type AIAnalysisStatus = NonNullable<Schemas["AIAnalysisResult"]["status"]>;
export type ReportSectionType = NonNullable<Schemas["ReportSection"]["section_type"]>;
export type ReportEditSource = NonNullable<Schemas["ReportVersion"]["edit_source"]>;
export type SubmissionCommentType = Schemas["SubmissionCommentType"];
export type NotificationChannel = NonNullable<Schemas["Notification"]["channel"]>;
export type NotificationStatus = NonNullable<Schemas["Notification"]["status"]>;

// --- Response / domain types (DeepRequired — see header comment) -----------------------------

export type PageInfo = DeepRequired<Schemas["PageInfo"]>;
export type UserProfile = DeepRequired<Schemas["UserProfile"]>;
export type Company = DeepRequired<Schemas["Company"]>;
export type CompanyCreateResponse = DeepRequired<Schemas["CompanyCreateResponse"]>;
export type Invitation = DeepRequired<Schemas["Invitation"]>;
export type Submission = DeepRequired<Schemas["Submission"]> & {
  /** Who received it (2026-11-18, My Network); null for submissions made before then. */
  sent_to?: SubmissionSentTo | null;
  /** The broker it's for, by name, and their brokerage (mock API, for the Client Quote's Broker row). */
  broker_name?: string | null;
  brokerage_name?: string | null;
};

/**
 * Who a submission went to: the brokerage's network, every insurer on Cover Compass, or the
 * insurers the broker picked from them ("selected", 2026-11-19).
 */
export interface SubmissionSentTo {
  send_to: "network" | "everyone" | "selected" | "insurer";
  /** The insurers' names (for "everyone", how many is enough). */
  insurers: string[];
  /**
   * The same insurers with their town, logo and whether they're in the brokerage's network, for
   * the broker's "Sent for quotation to" card (2026-11-19).
   */
  recipients?: NetworkInsurer[];
}
export type Document = DeepRequired<Schemas["Document"]>;
export type DocumentVersion = DeepRequired<Schemas["DocumentVersion"]>;
export type DocumentUploadResponseItem = DeepRequired<Schemas["DocumentUploadResponse"]>;
export type DocumentBatchUploadResponse = DeepRequired<Schemas["DocumentBatchUploadResponse"]>;
export type AIAnalysisResult = DeepRequired<Schemas["AIAnalysisResult"]>;
export type AIReview = DeepRequired<Schemas["AIReview"]>;
export type ReportSection = DeepRequired<Schemas["ReportSection"]>;
export type Approval = DeepRequired<Schemas["Approval"]>;
export type LoginResponse = DeepRequired<Schemas["LoginResponse"]>;
export type Vehicle = DeepRequired<Schemas["Vehicle"]>;
export type ClaimsExperiencePeriod = DeepRequired<Schemas["ClaimsExperiencePeriod"]>;
export type ClaimsListingEntry = DeepRequired<Schemas["ClaimsListingEntry"]>;
export type SubmissionComment = DeepRequired<Schemas["SubmissionComment"]>;
export type ActorSummary = DeepRequired<Schemas["ActorSummary"]>;
export type DocumentUploadSummary = DeepRequired<Schemas["DocumentUploadSummary"]>;
export type ActivitySummary = DeepRequired<Schemas["ActivitySummary"]>;
export type SubmissionListItem = DeepRequired<Schemas["SubmissionListItem"]>;
export type Notification = DeepRequired<Schemas["Notification"]>;
export type SelfHostedInferenceStatus = DeepRequired<Schemas["SelfHostedInferenceStatus"]>;
/**
 * Added 2026-09-10 (demo guide §2d) — an external broker company/contact recorded for submission
 * attribution only. Not a `User`: no role, no Cognito account. Distinct from the broker-`User`
 * directory `src/features/brokers/` already builds against `GET /users`/`role: "broker"`.
 */
export type Broker = DeepRequired<Schemas["Broker"]>;

/**
 * Added 2026-08-19 (demo guide §6c) — an additive extension of the shape this repo already used
 * for the plain activity timeline (occurred_at/label/actor_type only). `DeepRequired` is safe here
 * even though the new fields are individually nullable: it only strips `?` (property presence),
 * never the `| null` union, and every real response populates all of these keys (just sometimes
 * with a `null` value) per the spec's own description of the enrichment.
 */
export type TimelineEvent = DeepRequired<Schemas["TimelineEvent"]>;

// --- FleetRatingCalculation (§6a) ------------------------------------------------------------
//
// `result_snapshot`/`inputs_snapshot` are `additionalProperties: true` bags (same treatment as
// `StructuredSummary` above) — no named schema exists for their contents beyond the worked
// example in FRONTEND_CLIENT_DEMO_GUIDE.md §6a/§6b (`fleet_rating.override_variant.
// rate_required_excl_ipt`, `rpv_apportionment.base_rpv`/`.categories`/`.advisory_total_premium`).
// The exact shape of each `categories` row isn't documented anywhere in this repo (the knowledge
// base doc CLAUDE.md references, `docs/ai-analysis/HAULAGE_FLEET_KNOWLEDGE_BASE.md`, isn't present)
// — rendered generically (§6b's Calculate & Preview screen) rather than guessing field names.
export interface FleetRatingResultSnapshot {
  fleet_rating?: {
    override_variant?: {
      rate_required_excl_ipt?: number | null;
      [key: string]: unknown;
    } | null;
    [key: string]: unknown;
  } | null;
  rpv_apportionment?: {
    base_rpv?: Record<string, number> | null;
    categories?: Record<string, unknown>[] | null;
    advisory_total_premium?: number | null;
    [key: string]: unknown;
  } | null;
  // Added 2026-08-04 — the final Calculated GWP → discount → Discounted GWP → +IPT → Total
  // Payable figure, plus its own rate_adequacy (discounted_gwp / required_premium), distinct
  // from `rpv_apportionment`'s advisory-only rate-adequacy check.
  invoice?: {
    calculated_gwp?: number | null;
    commercial_discount_amount?: number | null;
    discounted_gwp?: number | null;
    ipt_amount?: number | null;
    total_payable?: number | null;
    rate_adequacy?: number | null;
    [key: string]: unknown;
  } | null;
}

export type FleetRatingCalculation = DeepRequired<
  Omit<Schemas["FleetRatingCalculation"], "result_snapshot" | "inputs_snapshot" | "ai_review_id">
> & {
  inputs_snapshot: Record<string, unknown>;
  result_snapshot: FleetRatingResultSnapshot;
  ai_review_id: string | null;
};

// --- StructuredSummary (hand-authored — see header comment on Report below) ------------------

export interface StructuredSummaryApplicant {
  full_name?: string | null;
  date_of_birth?: string | null;
  occupation?: string | null;
  employment_status?: string | null;
  current_address?: string | null;
  years_at_address?: number | null;
  marital_status?: string | null;
}

export interface StructuredSummaryAdditionalDriver {
  full_name?: string | null;
  date_of_birth?: string | null;
  relationship?: string | null;
  driving_experience_years?: number | null;
  licence_type?: string | null;
  claims_summary?: string | null;
}

export interface StructuredSummarySecurityFeature {
  feature?: string | null;
  status?: string | null;
}

export interface StructuredSummaryVehicle {
  make_model?: string | null;
  registration?: string | null;
  year?: number | null;
  engine?: string | null;
  transmission?: string | null;
  annual_mileage?: number | null;
  primary_use?: string | null;
  overnight_parking?: string | null;
  security_features?: StructuredSummarySecurityFeature[] | null;
}

export interface StructuredSummaryDrivingHistoryEntry {
  full_name?: string | null;
  licence_type?: string | null;
  years_driving?: number | null;
  licence_expiry_date?: string | null;
  penalty_points?: number | null;
  convictions?: string | null;
  disqualifications?: string | null;
  medical_conditions?: string | null;
}

export interface StructuredSummaryClaimYear {
  year?: string | null;
  count?: number | null;
  total_cost?: string | null;
}

export interface StructuredSummaryClaimDetail {
  date?: string | null;
  type?: string | null;
  fault_percentage?: number | null;
  amount?: string | null;
  status?: string | null;
  notes?: string | null;
}

export interface StructuredSummaryClaims {
  by_year?: StructuredSummaryClaimYear[] | null;
  detail?: StructuredSummaryClaimDetail[] | null;
}

export interface StructuredSummaryFinding {
  category?: string | null;
  severity?: "success" | "warning" | "critical" | string | null;
  title?: string | null;
  rationale?: string | null;
  rating?: string | null;
}

export interface StructuredSummaryNextSteps {
  broker?: string[] | null;
  underwriter?: string[] | null;
}

export interface StructuredSummaryDecision {
  status?: string | null;
  status_headline?: string | null;
  status_detail?: string | null;
  vri_amount?: string | null;
  decision_summary?: string | null;
}

export interface StructuredSummaryFactFinderItem {
  item?: string | null;
  status?: string | null;
  notes?: string | null;
}

export interface StructuredSummaryFactFinderChecklist {
  template_name?: string | null;
  items?: StructuredSummaryFactFinderItem[] | null;
  summary_statement?: string | null;
}

export interface StructuredSummaryPricingAdjustment {
  label?: string | null;
  amount?: string | null;
  percentage?: number | null;
  reason?: string | null;
  direction?: "addition" | "discount" | string | null;
}

export interface StructuredSummaryPricing {
  base_premium?: string | null;
  adjustments?: StructuredSummaryPricingAdjustment[] | null;
  subtotal?: string | null;
  insurance_premium_tax?: { percentage?: number | null; amount?: string | null } | null;
  estimated_annual_premium?: string | null;
}

// --- Haulage Fleet structured_summary additions (§6a/§6b) --------------------------------------
//
// Mirrors the same worked example as `FleetRatingResultSnapshot` above, but as the shape actually
// found in `Report.structured_summary` once a report has been created from a fleet AI review
// (demo guide §6a/§7's 2026-08-04 update) — every field independently nullable/absent per the
// same rules as the rest of `StructuredSummary`.

// Replaced the flat `client_name` string (2026-08-11) — the prospective insured's own company
// information extracted from the submission's documents, matching the client's own factfinder
// "Company information" section field for field.
// Every field independently `null`/absent when the documents don't state it, but the key itself
// (`company_details`) is always present.
export interface StructuredSummaryCompanyDetails {
  company_name?: string | null;
  trading_address?: string | null;
  business_entity_type?: string | null;
  business_trade?: string | null;
  business_type?: string | null;
  company_registration_number?: string | null;
  business_established_date?: string | null;
  director_bankruptcy_history?: string | null;
  company_website?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  vat_registered?: string | null;
}

export interface StructuredSummaryFleetRatingPeriod {
  accounting_year?: number | null;
  vehicle_years?: number | null;
  total_claims?: number | null;
  revised_claims?: number | null;
  ws_and_nil_claims?: number | null;
  total_claims_cost?: number | null;
  claims_smoother?: number | null;
  revised_claims_cost?: number | null;
  revised_ccpv?: number | null;
  inflation_factor?: number | null;
  inflated_revised_ccpv?: number | null;
  inflated_revised_claims_cost?: number | null;
  claims_frequency?: number | null;
  revised_claims_frequency?: number | null;
  include?: boolean | null;
}

export interface StructuredSummaryFleetRatingVariant {
  label?: string | null;
  ccpv?: number | null;
  vehicle_count?: number | null;
  rate_required_excl_ipt?: number | null;
}

export interface StructuredSummaryFleetRatingSubtotals {
  overall_ccpv?: number | null;
  overall_inflated_ccpv?: number | null;
  total_claims?: number | null;
  revised_claims?: number | null;
  ws_and_nil_claims?: number | null;
  vehicle_years?: number | null;
  claims_smoother?: number | null;
  total_claims_cost?: number | null;
  revised_claims_cost?: number | null;
  overall_inflated_claims_cost?: number | null;
  overall_claims_frequency?: number | null;
  overall_revised_claims_frequency?: number | null;
}

export interface StructuredSummaryFleetRating {
  periods?: StructuredSummaryFleetRatingPeriod[] | null;
  subtotals?: StructuredSummaryFleetRatingSubtotals | null;
  override_ccpv?: number | null;
  uninflated_variant?: StructuredSummaryFleetRatingVariant | null;
  inflated_variant?: StructuredSummaryFleetRatingVariant | null;
  override_variant?: StructuredSummaryFleetRatingVariant | null;
}

export interface StructuredSummaryRpvCategory {
  vehicle_type?: string | null;
  cover?: string | null;
  count?: number | null;
  rate_per_vehicle?: number | null;
  category_premium?: number | null;
}

export interface StructuredSummaryRpvApportionment {
  base_rpv?: Record<string, number> | null;
  categories?: StructuredSummaryRpvCategory[] | null;
  target_premium?: number | null;
  advisory_total_premium?: number | null;
  rate_adequacy?: number | null;
  vehicles_on_comp?: number | null;
  vehicles_on_cover_excl_luft?: number | null;
  goal_premium_comp?: number | null;
  assumption_d_holds?: boolean | null;
  flat_fallback_rate?: number | null;
}

export interface StructuredSummaryInvoice {
  calculated_gwp?: number | null;
  commercial_discount_percentage?: number | null;
  commercial_discount_amount?: number | null;
  discounted_gwp?: number | null;
  ipt_percentage?: number | null;
  ipt_amount?: number | null;
  total_payable?: number | null;
  required_premium?: number | null;
  rate_adequacy?: number | null;
}

/**
 * The shape documented in FRONTEND_CLIENT_DEMO_GUIDE.md §7's example JSON — hand-authored because
 * the OpenAPI spec only declares this as `type: object, additionalProperties: true` (an
 * intentionally loose bag, same treatment as `AIAnalysisResult.result` above it), not a named
 * schema `openapi-typescript` can generate a real type for. Every field (including every nested
 * object/array) can independently be `null`/absent — the LLM only populates what the source
 * documents actually state (CLAUDE.md §13) — so every field here is optional/nullable and
 * deliberately NOT run through `DeepRequired`; consuming code must degrade per-field, not assume
 * a fully-populated object.
 *
 * `decision`/`fact_finder_checklist`/`pricing` were added in the follow-up pass that closed the
 * demo guide §13 gap — all three are LLM output following a fixed rule set given in the prompt,
 * not a validated calculation/rules engine (demo guide §7/§13). `decision` supersedes the older
 * flat `premium`/`recommendation`/`risk_score` fields for display purposes but doesn't replace
 * them in the schema — analyses run before this field existed only have the flat fields.
 */
export interface StructuredSummary {
  policy_number?: string | null;
  premium?: string | null;
  vehicles?: number | null;
  drivers?: number | null;
  claims_5yr?: number | null;
  risk_score?: number | null;
  coverage_issues?: string[] | null;
  recommendation?: string | null;
  applicant?: StructuredSummaryApplicant | null;
  additional_drivers?: StructuredSummaryAdditionalDriver[] | null;
  vehicle?: StructuredSummaryVehicle | null;
  driving_history?: StructuredSummaryDrivingHistoryEntry[] | null;
  claims?: StructuredSummaryClaims | null;
  risk_findings?: StructuredSummaryFinding[] | null;
  next_steps?: StructuredSummaryNextSteps | null;
  decision?: StructuredSummaryDecision | null;
  fact_finder_checklist?: StructuredSummaryFactFinderChecklist | null;
  pricing?: StructuredSummaryPricing | null;
  // Added 2026-08-07 — both product lines.
  key_rating_factors?: string[] | null;
  // Haulage Fleet only (§6a/§6b) — absent on personal-lines analyses.
  fleet_rating?: StructuredSummaryFleetRating | null;
  rpv_apportionment?: StructuredSummaryRpvApportionment | null;
  invoice?: StructuredSummaryInvoice | null;
  // Replaced the flat `client_name` string (2026-08-11) — "who is buying this insurance" is now
  // the full `StructuredSummaryCompanyDetails` object (see definition above), not just a name.
  // Fleet only — personal lines already has `applicant.full_name` for this.
  company_details?: StructuredSummaryCompanyDetails | null;
  vehicles_extracted?: number | null;
  claims_experience_periods_extracted?: number | null;
  claims_listing_entries_extracted?: number | null;
  extraction_notes?: string | null;
  fleet_rating_calculation_id?: string | null;
}

/**
 * `structured_summary` is generated as an untyped `{ [key: string]: unknown } | null` bag (same
 * reason as `StructuredSummary` above) — replaced here with the real `StructuredSummary | null`
 * type rather than left opaque, since `ReportDocument`/`StructuredSummarySections` (§13) build
 * bespoke UI off it. Still present (non-optional) on every real response per the demo guide §8 —
 * only its value, not its presence, can be `null`.
 */
export type Report = DeepRequired<Omit<Schemas["Report"], "structured_summary">> & {
  structured_summary: StructuredSummary | null;
};

// Inline (not a named component schema) list-envelope shapes from the GET /companies and
// GET /invitations path responses — hand-declared since openapi-typescript doesn't surface an
// anonymous inline response schema under `components.schemas`.
export interface CompanyListResponse {
  items: Company[];
  page: PageInfo;
}
export interface InvitationListResponse {
  items: Invitation[];
  page: PageInfo;
}
// Real, flat pagination envelope (`{items, total, page, page_size}`) — matches GET /users'
// actual implementation and the demo guide §5a/§5b, not the nested `{items, page: PageInfo}`
// shape this file previously (incorrectly) modelled `GET /submissions` on before that endpoint
// was documented in detail.
export interface SubmissionListResponse {
  items: SubmissionListItem[];
  total: number;
  page: number;
  page_size: number;
}
export interface NotificationListResponse {
  items: Notification[];
  total: number;
  page: number;
  page_size: number;
}
// GET /brokers' response is an inline (unnamed) schema in the spec, same situation as the two
// list envelopes above — hand-written for the same reason.
export interface BrokerListResponse {
  items: Broker[];
  total: number;
  page: number;
  page_size: number;
}

// --- Haulage Fleet Risk Scoring (demo guide §6d, added 2026-10-30) --------------------------
// Internal roles only — a Broker never calls any of these endpoints (every one 403s for them).

export type RiskBand = DeepRequired<Schemas["RiskBand"]>;
export type RiskAnswer = DeepRequired<Schemas["RiskAnswer"]>;
export type RiskAnswerStatus = RiskAnswer["status"];
export type RiskQuestionSet = DeepRequired<Schemas["RiskQuestionSetResponse"]>;
export type RiskQuestion = RiskQuestionSet["sections"][number]["questions"][number];
export type RiskDecisionKind = Schemas["RiskDecisionRequest"]["decision"];

/** `question_set`/`rule_set`/`enquiry.broker(_contact)` are untyped objects in the spec, filled
 * in from demo guide §6d's example response. */
export type RiskAssessment = DeepRequired<
  Omit<Schemas["RiskAssessment"], "question_set" | "rule_set" | "enquiry">
> & {
  question_set: { id: string; name: string; version: string };
  rule_set: { id: string; version: string };
  enquiry: {
    insured_company_name: string | null;
    insured_company_number: string | null;
    broker: { id: string; name: string } | null;
    broker_contact: { id: string; company_name: string | null; contact_name: string } | null;
    date_received: string;
  };
};
export type RiskAssessmentStatus = RiskAssessment["status"];
export type RiskScore = NonNullable<RiskAssessment["score"]>;
export type RiskSectionSummary = RiskAssessment["sections"][number];
/** Advisory only (demo guide §6d, 2026-11-03) — flags never change the score. */
export type RiskFlag = DeepRequired<Schemas["RiskFlag"]>;
export type RiskEvidence = RiskAnswer["evidence"][number];
export type RiskDocumentRead = RiskAssessment["documents"][number];
export type RiskClaimsSummary = DeepRequired<Schemas["RiskClaimsSummary"]>;
export type RiskClaimsPeriod = DeepRequired<Schemas["RiskClaimsPeriod"]>;
export type RiskOutstandingQuestions = DeepRequired<Schemas["RiskOutstandingQuestions"]>;
export type RiskOutstandingQuestion = DeepRequired<Schemas["RiskOutstandingQuestion"]>;

// The next two are inline response schemas on their paths (not named components), so they're
// pulled from `paths` rather than hand-declared.
type JsonResponse<P extends keyof paths, M extends "get" | "post"> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": infer R } } };
}
  ? R
  : never;
export type RiskScoreHistoryEntry = DeepRequired<
  JsonResponse<"/api/v1/submissions/{submissionId}/risk-assessment/history", "get">
>[number];
export type RiskReportDownload = Omit<
  DeepRequired<
    JsonResponse<"/api/v1/submissions/{submissionId}/risk-assessment/report-downloads", "post">
  >,
  "report"
> & { report: RiskAssessment };

// --- Fact Finder Comparison (demo guide §6e, ADR-0010, added 2026-11-06) ---------------------
//
// A separate workflow from submissions: a comparison is its own record. Internal roles only.
// `summary`'s counts are `additionalProperties: integer` bags in the spec, so they read as
// `Record<string, number>` here; the keys are the ones the demo guide lists (matched/different/
// new/missing/all/total).

/**
 * Cover Compass Go's Fact Finder Checker (2026-11-20): a comparison is checked against one of the
 * organisation's own fact finder templates (Settings), not a fixed question set, so it also records
 * which one. `broker_contact_id` is the broker's user id (the desk's broker picker).
 */
export type FactFinderComparison = DeepRequired<Schemas["FactFinderComparison"]> & {
  template_id: string | null;
  template_name: string | null;
};
export type FactFinderComparisonStatus = FactFinderComparison["status"];
export type FactFinderComparisonSummary = NonNullable<FactFinderComparison["summary"]>;
export type FactFinderUnverifiedQuestion = FactFinderComparison["unverified_questions"][number];
export type FactFinderComparisonDocument = DeepRequired<Schemas["FactFinderComparisonDocument"]>;
export type FactFinderDocumentRole = FactFinderComparisonDocument["role"];
/** The spec types the report's `summary` as a bare object ("Same as FactFinderComparison.summary"), so it's typed as that here. */
export type FactFinderComparisonReport = Omit<DeepRequired<Schemas["FactFinderComparisonReport"]>, "summary" | "comparison"> & {
  summary: FactFinderComparison["summary"];
  comparison: FactFinderComparison;
};
export type FactFinderComparisonRow = DeepRequired<Schemas["FactFinderComparisonRow"]>;
export type FactFinderCategory = FactFinderComparisonRow["category"];
export type FactFinderDifferenceType = FactFinderComparisonRow["difference_types"][number];
export interface FactFinderComparisonList {
  items: FactFinderComparison[];
  total: number;
  page: number;
  page_size: number;
}
type CreatedJsonResponse<P extends keyof paths> = paths[P]["post"] extends {
  responses: { 201: { content: { "application/json": infer R } } };
}
  ? R
  : never;
export type FactFinderDocumentUploadResponse = DeepRequired<
  CreatedJsonResponse<"/api/v1/fact-finder-comparisons/{comparisonId}/documents">
>;

// --- Request types (left as the raw generated shape — optionality is real/meaningful) --------

export type LoginRequest = Schemas["LoginRequest"];
export type RefreshRequest = Schemas["RefreshRequest"];
export type LogoutEventRequest = Schemas["LogoutEventRequest"];
export type CompanyCreateRequest = Schemas["CompanyCreateRequest"];
export type InvitationCreateRequest = Schemas["InvitationCreateRequest"];
export type InvitationAcceptRequest = Schemas["InvitationAcceptRequest"];
export type SubmissionCreateRequest = Schemas["SubmissionCreateRequest"] & {
  /**
   * Who receives the request for quote (2026-11-18, My Network): the insurers connected to the
   * brokerage, or also every insurer on Cover Compass. A broker's own submissions only.
   */
  send_to?: SubmissionAudience;
  /**
   * With `send_to: "everyone"`, the insurers the broker picked from every insurer on Cover
   * Compass (2026-11-19). Left out, it goes to all of them.
   */
  insurer_ids?: string[];
};

export type SubmissionAudience = "network" | "everyone";
export type SubmissionUpdateRequest = Schemas["SubmissionUpdateRequest"];
export type DocumentUploadRequestItem = Schemas["DocumentUploadRequest"];
export type DocumentBatchUploadRequest = Schemas["DocumentBatchUploadRequest"];
export type AIReviewRetryRequest = Schemas["AIReviewRetryRequest"];
export type ReportSectionUpdateRequest = Schemas["ReportSectionUpdateRequest"];
export type ApprovalDecisionRequest = Schemas["ApprovalDecisionRequest"];
export type VehicleCreateRequest = Schemas["VehicleCreateRequest"];
export type ClaimsExperiencePeriodCreateRequest = Schemas["ClaimsExperiencePeriodCreateRequest"];
export type FleetRatingCalculationRequest = Schemas["FleetRatingCalculationRequest"];
export type UserUpdateRequest = Schemas["UserUpdateRequest"];
export type CommentCreateRequest = Schemas["CommentCreateRequest"];
export type ChangePasswordRequest = Schemas["ChangePasswordRequest"];
export type BrokerCreateRequest = Schemas["BrokerCreateRequest"];
export type BrokerUpdateRequest = Schemas["BrokerUpdateRequest"];
export type RiskAnswerUpdateRequest = Schemas["RiskAnswerUpdateRequest"];
export type RiskDecisionRequest = Schemas["RiskDecisionRequest"];
export type FactFinderComparisonCreateRequest = Schemas["FactFinderComparisonCreateRequest"] & {
  /** The fact finder template to check against; the default template when left out. */
  template_id?: string | null;
};
export type FactFinderDocumentUploadRequest = NonNullable<
  paths["/api/v1/fact-finder-comparisons/{comparisonId}/documents"]["post"]["requestBody"]
>["content"]["application/json"];

// --- Cover Compass Go: quote comparison (2026-11-10, reworked 2026-11-11) ----------------------
// Served only by the demo's mock API (`src/mock/`); there is no backend or OpenAPI spec for these
// yet, so they're hand-written here. Replace with generated types once a real API exists.

/** Status colours for the placements table. */
export type VarianceTone = "red" | "amber" | "green" | "neutral";

/** The three checks, in order: the quotes themselves, then excesses, then the policy wordings. */
export type ComparisonStage = "quotes" | "excesses" | "wordings";
/** Where a placement is: being read, at one of the three checks, or all checked. */
export type PlacementStage = ComparisonStage | "reading" | "complete";

/**
 * How much a difference matters: high (likely an error or a real gap in cover), medium (check it
 * before advising), low (minor), ok (the same, or better for the client).
 */
export type FindingSeverity = "high" | "medium" | "low" | "ok";

export interface ComparisonInsurer {
  id: string;
  name: string;
  /** The documents read for this insurer's quote. */
  documents: string[];
  premium: string | null;
  is_expiring: boolean;
}

export interface ComparisonRow {
  id: string;
  stage: ComparisonStage;
  /** What it's about: "Sums insured", "Excesses", or a key area such as "Working dogs". */
  area: string;
  item: string;
  /** Each insurer's position, keyed by insurer id. */
  values: Record<string, string>;
  severity: FindingSeverity;
  /** The difference in plain words, e.g. "Victor has left the telehandler off the schedule." */
  finding: string;
  /** A prompt for the broker, e.g. "Consider offering an Excess Waiver." */
  suggestion: string | null;
  /** From the class's comparison checklist (Settings). */
  key_area: boolean;
}

export interface Placement {
  id: string;
  client_name: string;
  reference: string;
  class_of_business: string;
  insurers: ComparisonInsurer[];
  stage: PlacementStage;
  stages_checked: ComparisonStage[];
  status_label: string;
  status_tone: VarianceTone;
  renewal_date: string;
  created_at: string;
  updated_at: string;
  rows: ComparisonRow[];
  /** Error Checker prompts the broker has confirmed ("Are all vehicle regs on the system?"), by prompt id. */
  prompts_confirmed: Record<string, { by: string; at: string }>;
  /** Who did what and when: the comparison's audit record (Consumer Duty). Oldest first. */
  audit: PlacementAuditEntry[];
  signed_off_at: string | null;
  signed_off_by: string | null;
}

export interface PlacementAuditEntry {
  at: string;
  by: string;
  action: string;
  detail: string | null;
}

export interface PlacementListResponse {
  items: Placement[];
  total: number;
}

/** The key areas every comparison for a class of business should cover (Settings). */
export interface ComparisonChecklist {
  id: string;
  class_of_business: string;
  areas: string[];
  updated_at: string;
}

export interface ComparisonChecklistListResponse {
  items: ComparisonChecklist[];
  total: number;
}

// --- Cover Compass Go: client management (2026-11-11) ------------------------------------------
// Mock API only, like placements above. Fields follow the existing Cover Compass client record.

export type ClientStatus =
  | "quote_stage"
  | "negotiation"
  | "current_client"
  | "renewal_approaching"
  | "lost_client"
  | "draft";

/** Everything about a client that the Add Client form and the details view edit. */
export interface ClientDetails {
  /** The brokerage's own reference for the client, e.g. "CR-10234". */
  client_reference: string | null;
  client_name: string;
  industry: string | null;
  revenue_band: string | null;
  employee_count: number | null;
  geographies: string[];
  coverage_requirements: string[];
  contact_email: string | null;
  contact_phone: string | null;
  main_address: string | null;
  postcode: string | null;
  date_established: string | null;
  organisation_type: string | null;
  website: string | null;
  total_revenue: number | null;
  wage_roll: number | null;
  buildings_property_sum: number | null;
  machinery_value: number | null;
  renewal_date: string | null;
  notes: string | null;
  current_broker: string | null;
  current_premium_total: number | null;
  claims_free: boolean | null;
  recent_claims_details: string | null;
  sells_in_us: boolean | null;
}

export interface Client extends ClientDetails {
  id: string;
  /** e.g. "Apex Logistics UK Ltd - Initial Assessment". */
  report_title: string;
  status: ClientStatus;
  coverage_type: string | null;
  current_insurer: string | null;
  created_at: string;
  updated_at: string;
}

// --- Cover Adequacy Checker (2026-11-25): how well a client is protected. Brokers only ------------

/** One cover a client holds, read from a policy and checked by the broker. */
export interface CoverPolicy {
  id: string;
  document_id: string | null;
  document_name: string | null;
  /** A key from `config/cover-adequacy.json`, "other", or null until chosen. */
  cover: string | null;
  insurer: string;
  limit: number | null;
  extensions: string[];
  start_date: string | null;
  expiry_date: string | null;
  /** Demo values, not really read from the document, until the broker confirms them. */
  example: boolean;
}

export type CoverGapKind = "missing" | "low_limit" | "expired" | "not_started";

/** A cover gap: what's missing or too low, and the points it costs (and closing it would add). */
export interface CoverGap {
  key: string;
  label: string;
  kind: CoverGapKind;
  title: string;
  description: string;
  limit: number | null;
  minimum: number | null;
  points: number;
  ask: string;
}

/** One expected cover against what's held. */
export interface CoverRow {
  key: string;
  label: string;
  status: "held" | CoverGapKind;
  insurer: string | null;
  limit: number | null;
  minimum: number | null;
  expiry_date: string | null;
}

export interface CoverResult {
  /** 0 to 100; 100 is best. */
  total: number;
  band: { label: string; tone: string } | null;
  rows: CoverRow[];
  /** Biggest first. */
  gaps: CoverGap[];
  /** Which version of the scoring rules made this score. */
  rules_version: string;
  scored_on: string;
}

export interface CoverCheck {
  id: string;
  client_id: string;
  client_name: string;
  industry: string | null;
  status: "reading" | "review" | "scored";
  documents: { id: string; name: string; size_bytes: number; read: boolean }[];
  policies: CoverPolicy[];
  result: CoverResult | null;
  reading_started_at: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CoverCheckListResponse {
  items: CoverCheck[];
  total: number;
}

export interface CoverCheckCreateRequest {
  client_id: string;
  documents: { name: string; size_bytes: number }[];
}

// --- Presentation Builder (2026-11-25): everything on a client, in one format for insurers -------

export type PresentationDocumentCategory =
  | "previous_schedule"
  | "proposal_form"
  | "claims"
  | "risk_management"
  | "contract"
  | "email"
  | "other";

export interface PresentationDocument {
  id: string;
  name: string;
  size_bytes: number;
  category: PresentationDocumentCategory;
  added_at: string;
  added_by: string;
}

/** Where public information is looked for. */
export interface PresentationSources {
  website: boolean;
  companies_house: boolean;
  news: boolean;
  reviews: boolean;
}

export type PresentationSectionKey =
  | "overview"
  | "risk"
  | "insurance"
  | "claims"
  | "risk_management"
  | "contracts"
  | "correspondence"
  | "public";

export interface PresentationSource {
  kind: "client" | "broker" | "document" | "public";
  name: string;
}

/** One line of the presentation, with where it came from. */
export interface PresentationItem {
  id: string;
  label: string;
  value: string;
  source: PresentationSource;
  /** Demo text, not really read from the document or found online. */
  example: boolean;
  included: boolean;
  edited: boolean;
}

export interface PresentationSection {
  key: PresentationSectionKey;
  title: string;
  items: PresentationItem[];
}

/** What the broker tells it, besides the documents. */
export interface PresentationInformation {
  website: string | null;
  company_number: string | null;
  /** The broker's own explanation of the risk. */
  risk_notes: string | null;
  sources: PresentationSources;
}

export interface Presentation extends PresentationInformation {
  id: string;
  client_id: string | null;
  client_name: string;
  status: "building" | "ready";
  documents: PresentationDocument[];
  sections: PresentationSection[];
  /** What insurers usually ask for that's still missing. */
  gaps: { id: string; label: string; hint: string }[];
  build_started_at: string;
  built_at: string | null;
  /** Information was added or changed since it was last put together. */
  changed: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface PresentationListResponse {
  items: Presentation[];
  total: number;
}

export type PresentationDocumentInput = Pick<PresentationDocument, "name" | "size_bytes" | "category">;

export interface PresentationCreateRequest extends PresentationInformation {
  client_id: string | null;
  client_name: string;
  documents: PresentationDocumentInput[];
}

export type PresentationItemUpdateRequest = Partial<Pick<PresentationItem, "value" | "included">>;

export interface ClientListResponse {
  items: Client[];
  total: number;
}

export type ClientCreateRequest = Partial<ClientDetails> & { client_name: string } & Partial<Pick<Client, "coverage_type" | "current_insurer">>;
export type ClientUpdateRequest = Partial<ClientDetails> &
  Partial<Pick<Client, "status" | "coverage_type" | "current_insurer">>;

/** What "AI Client Upload" read from a document, to prefill Add Client. */
export interface ClientExtractResponse {
  source_document: string;
  details: Partial<ClientDetails>;
  /** The product (coverage type) the document is about, if it says. */
  coverage_type: string | null;
}

// --- Cover Compass Go: Fact Finder Autofill (2026-11-11) ---------------------------------------
// Mock API only. A broker uploads their own fact finder template (Settings); last year's schedule
// documents are read to fill it in, and the broker checks what's missing before sending it on.

export type FactFinderQuestionType = "text" | "long_text" | "number" | "currency" | "date" | "yes_no";

export interface FactFinderQuestion {
  /** Stable key: the same question in different brokers' templates shares it. */
  id: string;
  /** The question as the broker's own template words it. */
  label: string;
  type: FactFinderQuestionType;
  required: boolean;
  /** How Risk Scoring scores the client's answer (2026-11-12). Absent or null: not scored. */
  scoring?: QuestionScoring | null;
}

export interface FactFinderTemplateSection {
  key: string;
  label: string;
  questions: FactFinderQuestion[];
}

export interface FactFinderTemplate {
  id: string;
  name: string;
  file_name: string;
  file_type: "pdf" | "word";
  uploaded_at: string;
  uploaded_by: string;
  is_default: boolean;
  sections: FactFinderTemplateSection[];
  /** Risk Scoring's bands for the total points (2026-11-12), lowest first. */
  score_bands?: ScoreBand[];
}

export interface FactFinderTemplateListResponse {
  items: FactFinderTemplate[];
  total: number;
}

export interface FactFinderTemplateCreateRequest {
  name: string;
  file_name: string;
  size_bytes: number;
}

export interface FactFinderEvidence {
  document_name: string;
  location: string;
  quote: string;
}

export interface FactFinderAnswer {
  value: string | null;
  /** Where the value came from: read from the documents, typed by the broker, or not yet given. */
  source: "ai" | "broker" | null;
  /** 0 to 1 for a value read from the documents. */
  confidence: number | null;
  evidence: FactFinderEvidence | null;
  confirmed: boolean;
  updated_at: string | null;
}

export type FactFinderStatus = "reading" | "in_review" | "finalised";

export interface FactFinderDocument {
  name: string;
  size_bytes: number;
  pages: number;
}

export interface FactFinder {
  id: string;
  client_id: string | null;
  client_name: string;
  template_id: string;
  template_name: string;
  status: FactFinderStatus;
  documents: FactFinderDocument[];
  /** The template's questions, copied when the fact finder starts so later template edits don't move it. */
  sections: FactFinderTemplateSection[];
  answers: Record<string, FactFinderAnswer>;
  created_at: string;
  updated_at: string;
  created_by: string;
  finalised_at: string | null;
  finalised_by: string | null;
}

export interface FactFinderListResponse {
  items: FactFinder[];
  total: number;
}

export interface FactFinderCreateRequest {
  client_id: string | null;
  client_name: string;
  template_id: string;
  documents: FactFinderDocument[];
}

export interface FactFinderAnswerUpdateRequest {
  value?: string | null;
  confirmed?: boolean;
}

// --- Cover Compass Go: modules from the original Cover Compass (2026-11-13) ----------------------
// Insurer Matching and appetite guides, Attack Intelligence, Market Intelligence and Team
// management, rebuilt on the mock API from the existing Cover Compass app (cover-compass25).

export type AppetiteDocumentType = "appetite_guide" | "product_brochure" | "terms_conditions";
export type AppetiteStatus = "processing" | "processed" | "error";
export type RiskAppetite = "conservative" | "moderate" | "aggressive";

/** An insurer's appetite guide and what was read from it. */
export interface AppetiteGuide {
  id: string;
  underwriter_name: string;
  document_type: AppetiteDocumentType;
  coverage_category: string;
  filename: string;
  status: AppetiteStatus;
  /** What was read from the guide; null until it has been read. */
  data: AppetiteData | null;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export interface AppetiteData {
  target_sectors: string[];
  specialty_focus: string[];
  geographic_coverage: string[];
  exclusions: string[];
  additional_products: string[];
  /** Products the insurer writes, matched against the client's coverage type. */
  products: string[];
  minimum_premium: number | null;
  maximum_premium: number | null;
  /** Largest limit the insurer offers, in £. */
  maximum_limit: number | null;
  risk_appetite: RiskAppetite | null;
  /** Free-text notes for placing the risk, e.g. "Prefers established farms of 5 years plus". */
  placement_notes: string | null;
}

export interface AppetiteGuideListResponse {
  items: AppetiteGuide[];
  total: number;
}

export interface AppetiteGuideCreateRequest {
  underwriter_name: string;
  document_type: AppetiteDocumentType;
  coverage_category: string;
  filename: string;
}

export type MatchConfidence = "high" | "medium" | "low";

/** One insurer scored against one client's profile. */
export interface InsurerMatch {
  guide_id: string;
  underwriter_name: string;
  coverage_category: string;
  match_score: number;
  confidence: MatchConfidence;
  reasons: string[];
  concerns: string[];
  recommended_approach: string;
  /** Each 0-100. */
  alignment: {
    industry_fit: number;
    coverage_fit: number;
    revenue_alignment: number;
    risk_appetite_match: number;
    geographic_match: number;
  };
  shortlisted: boolean;
}

export interface InsurerMatchResult {
  client_id: string;
  client_name: string;
  analysed_at: string;
  guides_analysed: number;
  matches: InsurerMatch[];
}

export type AttackSeverity = "critical" | "high" | "medium" | "low";

export interface AttackPoint {
  id: string;
  issue: string;
  section: string;
  impact: string;
  severity: AttackSeverity;
  evidence: string;
  broker_talking_point: string;
}

export interface MarketBenchmark {
  metric: string;
  current_value: string;
  market_average: string;
  gap: string;
}

export interface RecommendedCarrier {
  name: string;
  match_score: number;
  reasons: string[];
  source: "Appetite guide";
}

export type AttackAnalysisStatus = "reading" | "complete";

/** "Attack Intelligence": an incumbent's quote or policy read for weaknesses to win the client. */
export interface AttackAnalysis {
  id: string;
  client_id: string | null;
  client_name: string;
  incumbent_insurer: string | null;
  document_name: string;
  status: AttackAnalysisStatus;
  opportunity_score: number | null;
  attack_points: AttackPoint[];
  key_weaknesses: string[];
  competitive_advantages: string[];
  market_benchmarks: MarketBenchmark[];
  recommended_carriers: RecommendedCarrier[];
  client_summary: string | null;
  attack_strategy: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface AttackAnalysisListResponse {
  items: AttackAnalysis[];
  total: number;
}

export interface AttackAnalysisCreateRequest {
  client_id: string | null;
  client_name: string;
  document_name: string;
}

/** One insurer's record for one class and industry over the last 24 months of placements. */
// Market insight (2026-11-25, brokers only): what's said about a market, and what our quotes show.

/** Which way prices are going: falling, rising or level. */
export type MarketSignal = "softening" | "firming" | "neutral";

export interface MarketInsight {
  key: string;
  label: string;
  capacity: "Increasing" | "Steady" | "Reducing";
  /** What articles, reports and interviews point to. */
  outside_signal: MarketSignal;
  /** Like-for-like change in percent; null when there are too few quotes. */
  rate_change: number | null;
  previous_rate_change: number | null;
  direction: MarketSignal | null;
  quotes: number;
  sources: number;
  /** A few sentences, written from the figures. */
  synopsis: string[];
}

export interface MarketSource {
  id: string;
  kind: "article" | "report" | "interview";
  title: string;
  takeaway: string;
  published_at: string;
}

export interface MarketOwnQuote {
  placement_id: string;
  client_name: string;
  expiring: number;
  lowest: number;
  change: number;
}

export interface MarketInsightDetail extends MarketInsight {
  months: number;
  average_premium: number | null;
  insurers_per_risk: number | null;
  /** Three months each, oldest first. */
  trend: { to: string; rate_change: number | null; quotes: number }[];
  by_industry: { industry: string; quotes: number; rate_change: number | null }[];
  own_quotes: MarketOwnQuote[];
  drivers: string[];
  for_clients: string[];
  articles: MarketSource[];
}

export interface MarketInsightListResponse {
  items: MarketInsight[];
}

export interface MarketIntelligenceRow {
  underwriter_name: string;
  policy_type: string;
  industry: string;
  total_placements: number;
  win_rate_percentage: number;
  quote_rate_percentage: number;
  avg_premium: number;
  avg_response_days: number;
  /** 1 = best in its policy type. */
  competitiveness_ranking: number;
}

export interface MarketIntelligenceResponse {
  rows: MarketIntelligenceRow[];
  data_points: number;
  period_months: number;
}

/**
 * A person's role in their organisation (2026-11-17): `company_admin` is the **Account Owner**
 * (the account holder: full access, manages the team), `broker` a broker invited to a brokerage and
 * `underwriter` (2026-11-18) an underwriter invited to an underwriter organisation, each with the
 * access the owner chose per area. The old `viewer` role became a broker with View only everywhere.
 */
export type TeamRole = "company_admin" | "broker" | "underwriter";
export type TeamMemberStatus = "active" | "inactive";

export interface TeamMember {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  job_title: string | null;
  role: TeamRole;
  status: TeamMemberStatus;
  /** What they can use. Always full for an account owner. */
  access: AccessMap;
  /** False for example people in the demo data who have never signed in here. */
  can_sign_in: boolean;
  last_login_at: string | null;
  login_count: number;
  joined_at: string;
}

export type InviteStatus = "pending" | "accepted" | "expired";

/**
 * An invitation (2026-11-17): just an email, plus the role and access. The person gives their own
 * first and last name when they accept.
 */
export interface TeamInvite {
  id: string;
  email: string;
  role: TeamRole;
  /** What they'll be able to use once they accept. */
  access: AccessMap;
  /** The secret part of their invite link (`/accept-invite/<token>`). */
  invite_token: string;
  status: InviteStatus;
  invited_by: string;
  created_at: string;
  expires_at: string;
}

export interface TeamOverview {
  organisation_name: string;
  organisation_type: FirmType;
  members: TeamMember[];
  /** Pending and expired invitations. Only the account owner gets these; everyone else gets none. */
  invites: TeamInvite[];
}

export interface TeamInviteRequest {
  email: string;
  role: TeamRole;
  /** For a broker; ignored for an account owner, who always has full access. */
  access?: AccessMap;
}

export interface TeamMemberUpdateRequest {
  first_name?: string;
  last_name?: string;
  job_title?: string | null;
  role?: TeamRole;
  status?: TeamMemberStatus;
  access?: AccessMap;
}

/** `GET /me/access`: who the signed-in person is and what they can use. */
export interface MyAccess {
  kind: UserKind;
  firm_id: string | null;
  /** A brokerage or an underwriter organisation; null for the platform admin. */
  firm_type: FirmType | null;
  firm_name: string | null;
  /** The organisation's logo (`OrganisationDetails.logo`), shown in the sidebar. */
  firm_logo: string | null;
  access: AccessMap;
}

/** Sign in for the first time from an invite link, choosing a password. */
export interface AcceptInviteRequest {
  token: string;
  /** Only for a new organisation's account owner, who names it when accepting. */
  organisation_name?: string;
  first_name: string;
  last_name: string;
  job_title: string;
  password: string;
}

/** `GET /auth/invites/<token>`: who an invite link is for, shown before they choose a password. */
export interface InvitePreview {
  email: string;
  role: TeamRole;
  /** Empty for a new organisation whose account owner hasn't named it yet. */
  firm_name: string;
  /** A brokerage or an underwriter organisation. */
  firm_type: FirmType;
  /** True when this person names the organisation as they accept (a new account owner). */
  needs_organisation_name: boolean;
  invited_by: string;
  status: InviteStatus;
  expires_at: string;
}

// --- Platform admin: broker and underwriter accounts (2026-11-17, 2026-11-18) ---------------------

export type BrokerAccountStatus = "active" | "inactive";

/**
 * One organisation on the platform, with its account owner: a brokerage, or (2026-11-18) an
 * underwriter organisation. The name stays `BrokerAccount` because brokerages came first.
 */
export interface BrokerAccount {
  id: string;
  type: FirmType;
  name: string;
  /** The organisation's logo, if its owner has added one. */
  logo: string | null;
  status: BrokerAccountStatus;
  created_at: string;
  /** The account owner once they've accepted, else null. */
  owners: { id: string; name: string; email: string; last_login_at: string | null }[];
  /** The owner's invitation while it hasn't been accepted. */
  owner_invite: TeamInvite | null;
  members: number;
  /** Brokerages only (0 for an underwriter organisation). */
  clients: number;
  comparisons: number;
  /** Underwriter organisations: submissions they've risk scored. */
  risk_scores: number;
  /** Subscription tier and user limit (2026-11-18, from the live Cover Compass). */
  plan: OrganisationPlan;
  /** Invitations not yet accepted and not expired; they count towards the user limit. */
  pending_invites: number;
}

/** Subscription tiers, as in the live Cover Compass's `broker_companies.subscription_tier`. */
export type PlanTier = "basic" | "professional" | "enterprise";

export interface OrganisationPlan {
  tier: PlanTier;
  /** Most people (members plus waiting invitations) the organisation can have; null for no limit. */
  max_users: number | null;
}

/**
 * Which modules an organisation has (2026-11-18, the live Cover Compass's per-company features).
 * A missing area is on. A module that is off is No access for everyone there, its owner included.
 */
export type OrganisationFeatures = Partial<Record<AccessArea, boolean>>;

/** One person in an organisation, as the platform admin sees them. */
export interface AdminMember {
  id: string;
  name: string;
  email: string;
  job_title: string | null;
  role: TeamRole;
  status: TeamMemberStatus;
  /** "Full access", "View only", or "6 of 10 areas". */
  access_summary: string;
  last_login_at: string | null;
  login_count: number;
  joined_at: string;
}

/** `GET /admin/accounts/:id`: one organisation in full. */
export interface AdminAccountDetail extends BrokerAccount {
  details: OrganisationDetails | null;
  features: Record<AccessArea, boolean>;
  people: AdminMember[];
  invites: TeamInvite[];
}

export interface AdminAccountUpdateRequest {
  status?: BrokerAccountStatus;
  name?: string;
  details?: Partial<OrganisationDetails>;
  plan?: Partial<OrganisationPlan>;
  features?: OrganisationFeatures;
}

/** The same details under the name the platform admin's screens use. */
export type OrganisationDetails = CompanyDetails;

/** The platform admin inviting someone into an existing organisation. */
export interface AdminInviteRequest {
  email: string;
  role: TeamRole;
  access?: AccessMap;
}

/** `GET /admin/analytics`: counted across every organisation (2026-11-18, the live Analytics and Marketplace tabs). */
export interface AdminAnalytics {
  organisations: { brokers: number; underwriters: number; switched_off: number; by_tier: Record<PlanTier, number> };
  people: { total: number; active_7_days: number; pending_invites: number };
  work: {
    documents: number;
    documents_today: number;
    clients: number;
    comparisons: number;
    risk_scores: number;
    fact_finders: number;
    submissions: number;
    vri_published: number;
  };
  /** Documents uploaded per day, oldest first, for the last 14 days. */
  daily_documents: { date: string; count: number }[];
  top_organisations: { id: string; name: string; type: FirmType; documents: number }[];
  marketplace: {
    insurers: { name: string; quotes: number }[];
    classes: { name: string; comparisons: number; average_premium: number | null }[];
    average_premium: number | null;
    quotes: number;
    comparisons_completed: number;
  };
}

export type AdminReportType = "comparison" | "risk" | "vri";

/** One report anywhere on the platform (2026-11-18, the live Reports tab). */
export interface AdminReportRow {
  id: string;
  type: AdminReportType;
  title: string;
  organisation_id: string;
  organisation_name: string;
  client_name: string;
  prepared_by: string | null;
  status: string;
  /** A short result: the recommended insurer, the score and band, or the indicated premium. */
  result: string | null;
  created_at: string;
}

/** `GET /admin/accounts/:id/documents` and the document library share one row shape. */
export type AdminDocumentList = { items: LibraryDocument[]; total: number };

/** Platform settings (2026-11-18). Each one changes how the demo behaves. */
export interface PlatformSettings {
  /** How long a new invitation link works for. */
  invite_days: number;
  /** Shortest password allowed when accepting an invitation or changing a password. */
  min_password_length: number;
  /** While on, only the platform admin can sign in; everyone else sees the message. */
  maintenance: { on: boolean; message: string };
  /** What a new organisation starts on. */
  default_plan: OrganisationPlan;
}

export interface BrokerAccountListResponse {
  items: BrokerAccount[];
  total: number;
}

/**
 * The platform admin invites a Broker Account Owner by email only (2026-11-17). The owner names the
 * organisation and gives their own name when accepting.
 */
export interface BrokerAccountCreateRequest {
  owner_email: string;
  /** Which kind of organisation to create (default broker). */
  type?: FirmType;
  /** Tier and user limit; the platform settings' default plan when left out. */
  plan?: Partial<OrganisationPlan>;
}

// --- Cover Compass Go: Risk Scoring against the broker's own templates (2026-11-12) ------------
// Mock API only. Each template question can say what answer the broker expects and how many
// penalty points each answer scores (0 is best). A client's completed fact finder is scored
// against it. The points in the demo are made-up examples; brokers will supply their own.

/** Points for a yes/no answer, or for a text answer containing `answer` (case-insensitive). */
export interface ScoreOption {
  answer: string;
  points: number;
}

/** Points for a number, money amount or (for a date) years since then: `min` <= value < `max`. */
export interface ScoreRange {
  min: number | null;
  max: number | null;
  points: number;
}

export interface QuestionScoring {
  /** What the broker is looking for, in their words, e.g. "No" or "Trading 5 years or more". */
  expected: string;
  /** Yes/no answers, or keyword matches for text (the first match wins). */
  options: ScoreOption[];
  /** Number, money and date questions. */
  ranges: ScoreRange[];
  /** An answer that matches no option or range. */
  other_points: number;
  /** Left blank: counted at this until the client answers (worst case). */
  unanswered_points: number;
}

export interface ScoreBand {
  key: string;
  label: string;
  /** The band's highest total, or null for the top band. */
  max: number | null;
  tone: "low" | "medium" | "high";
  action: string;
}

export interface TemplateScoringUpdateRequest {
  /** Question id → its scoring, or null to stop scoring it. */
  scoring: Record<string, QuestionScoring | null>;
  score_bands: ScoreBand[];
}

export type RiskScoreStatus = "reading" | "scored" | "approved";

export interface RiskScoreAnswer {
  value: string | null;
  /** Read from the uploaded fact finder, taken from Fact Finder Autofill, or entered by the broker. */
  source: "document" | "fact_finder" | "broker" | null;
  evidence: FactFinderEvidence | null;
  updated_at: string | null;
}

export type RiskQuestionOutcome = "expected" | "points" | "unanswered" | "not_scored";

export interface RiskQuestionResult {
  points: number;
  max_points: number;
  outcome: RiskQuestionOutcome;
  /** The option or range that matched, in words. */
  matched: string | null;
}

export interface RiskScoreResult {
  total: number;
  max_total: number;
  band: ScoreBand | null;
  counts: Record<RiskQuestionOutcome, number>;
  questions: Record<string, RiskQuestionResult>;
  sections: { key: string; label: string; points: number; max_points: number }[];
}

export interface RiskScoreRecord {
  id: string;
  /** Set when the risk score belongs to a placement desk submission (its Risk Scoring step). */
  submission_id?: string | null;
  client_id: string | null;
  client_name: string;
  template_id: string;
  template_name: string;
  source: { kind: "upload" | "fact_finder"; fact_finder_id: string | null; documents: FactFinderDocument[] };
  status: RiskScoreStatus;
  /** The template's questions and scoring, copied when scored (Rescore picks up later edits). */
  sections: FactFinderTemplateSection[];
  score_bands: ScoreBand[];
  answers: Record<string, RiskScoreAnswer>;
  /** Null while the fact finder is being read. */
  result: RiskScoreResult | null;
  created_at: string;
  updated_at: string;
  created_by: string;
  approved_at: string | null;
  /** Who approved it, by name. */
  approved_by: string | null;
}

export interface RiskScoreListResponse {
  items: RiskScoreRecord[];
  total: number;
}

export interface RiskScoreCreateRequest {
  /** One of `client_id` or `submission_id`: a submission scores its own uploaded documents. */
  client_id: string | null;
  submission_id?: string | null;
  template_id: string;
  /** Score a fact finder from Fact Finder Autofill, or the uploaded `documents`. */
  fact_finder_id: string | null;
  documents: FactFinderDocument[];
}

// --- Cover Compass Go: from the original Cover Compass, round two (2026-11-17) --------------------
// Broker profile, the document library and Email Integration, on the mock API only.

/** A broker's own profile ("My profile"), with figures counted from their work in the demo. */
export interface BrokerProfile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  /** First and last name together. */
  full_name: string;
  /** The person's organisation (shown as "Company name"). Only its account owner can rename it. */
  organisation_name: string | null;
  /** The brokerage's registered details. Shared by everyone in it; only its account owner can change them. */
  company_details: CompanyDetails | null;
  job_title: string;
  /** e.g. "Commercial Lines" (as on the live Cover Compass profile). */
  department: string | null;
  phone: string | null;
  bio: string | null;
  /** Areas of specialisation, e.g. "Agriculture", "Fleet". */
  specialisms: string[];
  updated_at: string | null;
  stats: {
    clients: number;
    comparisons: number;
    risk_scores: number;
    fact_finders: number;
    emails_sent: number;
  };
}

/**
 * An organisation's details (2026-11-17/18), kept by its account owner on "My profile" and by the
 * platform admin. Dev's registered details (Companies House and VAT numbers, registered address),
 * plus the live Cover Compass's contact details (phone, website) and the logo. Blank is null.
 */
export interface CompanyDetails {
  /** Companies House number: 8 digits, or 2 letters and 6 digits (e.g. SC123456). */
  registration_number: string | null;
  /** UK VAT number, e.g. GB123456789. */
  vat_number: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  town: string | null;
  county: string | null;
  postcode: string | null;
  country: string | null;
  phone: string | null;
  website: string | null;
  /**
   * The organisation's logo (2026-11-18), as a PNG, JPEG or WebP `data:` URL resized in the
   * browser. The demo keeps it in the browser's storage; a real backend would store the file.
   */
  logo: string | null;
}

export type BrokerProfileUpdateRequest = Partial<Pick<BrokerProfile, "first_name" | "last_name" | "organisation_name" | "job_title" | "department" | "phone" | "bio" | "specialisms">> & {
  /** Account owner only. */
  company_details?: Partial<CompanyDetails>;
};

/** Where a document in the library was uploaded. */
export type LibraryDocumentFeature = "quote_comparison" | "fact_finder" | "template" | "risk_scoring" | "appetite_guide" | "attack_intelligence" | "presentation_builder" | "cover_adequacy";

/** One uploaded file, gathered from every feature that keeps its name (the file itself is never kept). */
export interface LibraryDocument {
  id: string;
  name: string;
  /** What the file is, in words: "Insurer quote", "Fact finder", "Appetite guide"… */
  kind: string;
  feature: LibraryDocumentFeature;
  client_name: string | null;
  /** The record it belongs to, e.g. the comparison's reference, and where it opens. */
  used_in: string;
  link: string;
  uploaded_by: string | null;
  uploaded_at: string;
  size_bytes: number | null;
}

export interface LibraryDocumentListResponse {
  items: LibraryDocument[];
  total: number;
}

export type EmailTemplateKey = "quote_follow_up" | "insurer_shortlist" | "meeting_request" | "blank";

/** An email written in Email Integration. The demo records it; it is never actually sent. */
export interface SentEmail {
  id: string;
  template: EmailTemplateKey;
  client_id: string | null;
  client_name: string | null;
  placement_id: string | null;
  to: string;
  subject: string;
  body: string;
  sent_by: string;
  sent_at: string;
}

export interface SentEmailListResponse {
  items: SentEmail[];
  total: number;
}

export interface EmailCreateRequest {
  template: EmailTemplateKey;
  client_id: string | null;
  placement_id: string | null;
  to: string;
  subject: string;
  body: string;
}

/** A template filled in for a client (and a comparison), for the broker to edit before sending. */
export interface EmailDraft {
  to: string;
  subject: string;
  body: string;
}

export interface EmailDraftRequest {
  template: EmailTemplateKey;
  client_id: string | null;
  placement_id: string | null;
}

// --- Activity (2026-11-18): who did what, for every kind of user ---------------------------------

/**
 * What an activity is about: one of the access areas, or the team, someone's account, the
 * placement desk, or the platform admin's work on an organisation.
 */
export type ActivityArea = AccessArea | "team" | "account" | "desk" | "platform" | "network";

// --- My Network (2026-11-18): a brokerage's own panel of insurers --------------------------------

/**
 * - `invited`: the insurer wasn't on Cover Compass; they've been sent a sign-up link.
 * - `pending`: the insurer is on Cover Compass and hasn't answered yet.
 * - `connected`: they receive the brokerage's requests for quote.
 * - `declined`: the insurer said no.
 */
export type NetworkStatus = "invited" | "pending" | "connected" | "declined";

/** One connection, seen from either side. */
export interface NetworkConnection {
  id: string;
  status: NetworkStatus;
  /** The other organisation: the insurer for a broker, the brokerage for an insurer. */
  organisation_id: string;
  organisation_name: string;
  logo: string | null;
  /**
   * The other organisation's profile (2026-11-18): address, phone, website, registration and VAT
   * numbers, as its account owner set them in My profile. Null until an invited insurer joins.
   */
  details: CompanyDetails | null;
  /** Who the broker asked (an underwriter's email, or where the sign-up link went). */
  contact_email: string;
  requested_by: string;
  requested_at: string;
  responded_at: string | null;
  /** The sign-up link's secret, for an insurer invited to join (broker's account owner only). */
  invite_token: string | null;
  invite_expires_at: string | null;
}

export interface NetworkOverview {
  /** Which side this organisation is on. */
  side: "broker" | "underwriter";
  organisation_name: string;
  connections: NetworkConnection[];
}

export interface NetworkConnectRequest {
  email: string;
  /** What to call the insurer until they join, when they aren't on Cover Compass yet. */
  insurer_name?: string | null;
}

/** For a new submission: who it would go to. Anyone in the brokerage can ask. */
export interface NetworkRecipients {
  connected: { id: string; name: string }[];
  /** Every insurer on Cover Compass. */
  everyone: number;
  /** Every insurer on Cover Compass, by name, for the broker to choose from (2026-11-19). */
  insurers: NetworkInsurer[];
}

/** An insurer a broker can send a request for quote to. */
export interface NetworkInsurer {
  id: string;
  name: string;
  /** Connected to the broker's brokerage (My Network). */
  connected: boolean;
  /** Where it is, e.g. "Leeds", from its organisation details. */
  location: string | null;
  logo: string | null;
}

/** One thing someone did on the platform (mock API only). */
export interface ActivityEntry {
  id: string;
  at: string;
  actor_id: string | null;
  actor_name: string;
  /** The organisation it happened in; null for platform-wide changes (System settings). */
  organisation_id: string | null;
  organisation_name: string | null;
  /** Another organisation that also sees it: the brokerage whose submission the desk worked on. */
  shared_with: string[];
  /** The person it was about (invited, switched off), who sees it under Mine. */
  subject_user_id: string | null;
  area: ActivityArea;
  /** What they did, after their name: "signed off the quote comparison for". */
  action: string;
  /** What it was done to: "Pen-y-Bryn Farm". */
  target: string | null;
  /** Where to see it, for people in the organisation. */
  link: string | null;
}

export type ActivityScope = "mine" | "organisation" | "all";

export interface ActivityListItem extends ActivityEntry {
  /** Done by someone else since the viewer last looked. */
  unread: boolean;
}

export interface ActivityListResponse {
  items: ActivityListItem[];
  total: number;
  unread: number;
  /** The scopes this person can choose from. */
  scopes: ActivityScope[];
}
