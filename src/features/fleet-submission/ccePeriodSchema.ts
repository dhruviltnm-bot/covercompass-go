import { z } from "zod";

const money = z.coerce.number();
const optionalExcess = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.coerce.number().nullable(),
);

// Mirrors ClaimsExperiencePeriodCreateRequest (docs/architecture/openapi-phase1.yaml) — every
// field the rating engine reads for one 12-month policy period (demo guide §6a/§6b Screen 3).
export const ccePeriodFormSchema = z.object({
  policy_period_start: z.string().min(1, "Start date is required"),
  policy_period_end: z.string().min(1, "End date is required"),
  accounting_year: z.coerce.number().int("Enter a whole year"),
  vehicle_years: money,
  total_number_of_claims: z.coerce.number().int(),
  number_of_ws_and_nil_claims: z.coerce.number().int(),
  amount_claims_paid_ad: money,
  amount_claims_paid_ft: money,
  amount_claims_paid_tp: money,
  count_claims_outstanding: z.coerce.number().int(),
  amount_claims_outstanding_ad: money,
  amount_claims_outstanding_ft: money,
  amount_claims_outstanding_tp: money,
  claims_smoother: money,
  excess_ad: optionalExcess,
  excess_ft: optionalExcess,
  excess_ws: optionalExcess,
  inflation_percentage: money,
  include: z.boolean(),
});

export type CcePeriodFormValues = z.infer<typeof ccePeriodFormSchema>;

// A made-up example period (2026-11-17), so a demo starts from a realistic form rather than zeros.
export const CCE_PERIOD_FORM_DEFAULTS: CcePeriodFormValues = {
  policy_period_start: "2024-04-01",
  policy_period_end: "2025-03-31",
  accounting_year: 2024,
  vehicle_years: 12,
  total_number_of_claims: 4,
  number_of_ws_and_nil_claims: 1,
  amount_claims_paid_ad: 8400,
  amount_claims_paid_ft: 1200,
  amount_claims_paid_tp: 6300,
  count_claims_outstanding: 0,
  amount_claims_outstanding_ad: 0,
  amount_claims_outstanding_ft: 0,
  amount_claims_outstanding_tp: 0,
  claims_smoother: 0,
  excess_ad: null,
  excess_ft: null,
  excess_ws: null,
  inflation_percentage: 5,
  include: true,
};
