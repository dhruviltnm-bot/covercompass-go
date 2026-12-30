import type { ClientDetails, ClientStatus } from "@/api/types";

/** Client Management's options (2026-11-11), from the existing Cover Compass client screen. */
export const CLIENTS_PATH = "/clients";

/**
 * Client statuses. `className` is the solid fill (kept for anything that still wants it);
 * `soft` is the calm tinted pill the screens use (2026-11-23), so a list of clients isn't a wall of
 * saturated colour.
 */
export const STATUS_OPTIONS: { value: ClientStatus; label: string; className: string; soft: string }[] = [
  { value: "quote_stage", label: "Quote Stage", className: "bg-blue-500", soft: "border-sky-200 bg-sky-50 text-sky-800" },
  { value: "negotiation", label: "Negotiation", className: "bg-purple-500", soft: "border-violet-200 bg-violet-50 text-violet-800" },
  { value: "current_client", label: "Current Client", className: "bg-green-600", soft: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  { value: "renewal_approaching", label: "Renewal Approaching", className: "bg-orange-500", soft: "border-amber-200 bg-amber-50 text-amber-800" },
  { value: "lost_client", label: "Lost Client", className: "bg-red-500", soft: "border-rose-200 bg-rose-50 text-rose-800" },
  { value: "draft", label: "Draft", className: "bg-slate-500", soft: "border-slate-200 bg-slate-50 text-slate-700" },
];

export const INDUSTRY_OPTIONS: { value: string; label: string }[] = [
  { value: "agriculture", label: "Agriculture" },
  { value: "construction", label: "Construction" },
  { value: "education", label: "Education" },
  { value: "energy", label: "Energy / Utilities" },
  { value: "financial_services", label: "Financial Services" },
  { value: "healthcare", label: "Healthcare" },
  { value: "hospitality", label: "Hospitality / Leisure" },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "professional_services", label: "Professional Services" },
  { value: "property", label: "Property / Real Estate" },
  { value: "retail", label: "Retail" },
  { value: "technology", label: "Technology" },
  { value: "transport", label: "Transport / Logistics" },
  { value: "other", label: "Other" },
];

export const REVENUE_BAND_OPTIONS: { value: string; label: string }[] = [
  { value: "0-500k", label: "£0 - £500K" },
  { value: "500k-1m", label: "£500K - £1M" },
  { value: "1-5m", label: "£1M - £5M" },
  { value: "5-10m", label: "£5M - £10M" },
  { value: "10-50m", label: "£10M - £50M" },
  { value: "50m+", label: "£50M+" },
];

/** The existing Cover Compass list, in its order (Zurich and the two MGAs are fine here: 2026-11-11). */
export const INSURER_OPTIONS = [
  "Zurich Insurance",
  "AXA Insurance",
  "Chubb Insurance",
  "Allianz Commercial",
  "RSA Insurance Group",
  "Hiscox",
  "CFC Underwriting",
  "Aviva",
  "QBE Insurance",
  "Markel",
  "Liberty Mutual",
  "Beazley",
  "Travelers",
  "Axis",
  "Hartford",
  "Ecclesiastical",
  "Pen Underwriting",
  "Jensten",
  "DOA",
  "Coalition",
  "Other",
];

export const COVERAGE_TYPE_OPTIONS = [
  "Cyber",
  "Professional Indemnity (PI)",
  "Commercial Combined",
  "Employers Liability",
  "Public Liability (PL)",
  "Management Combined",
  "Commercial Motor",
  "Directors & Officers (D&O)",
  "Property",
  "Business Interruption",
  "Other",
];

export function statusMeta(status: ClientStatus) {
  return STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[STATUS_OPTIONS.length - 1];
}

export function industryLabel(value: string | null): string | null {
  if (!value) return null;
  return INDUSTRY_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function revenueBandLabel(value: string | null): string | null {
  if (!value) return null;
  return REVENUE_BAND_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days from today to the renewal date (negative once overdue), or null. */
export function daysToRenewal(renewalDate: string | null, now = Date.now()): number | null {
  if (!renewalDate) return null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const renewal = new Date(renewalDate);
  renewal.setHours(0, 0, 0, 0);
  return Math.ceil((renewal.getTime() - today.getTime()) / DAY);
}

/** Red when overdue or under 30 days, orange under 60, green beyond. */
/**
 * How close a renewal is. `className` is the solid fill; `text` is the text colour the list uses
 * (2026-11-23): red inside 30 days or overdue, amber inside 60, plain otherwise, so only the
 * renewals that need attention stand out.
 */
export function renewalBadge(days: number): { label: string; className: string; text: string } {
  const className = days < 30 ? "bg-red-500" : days < 60 ? "bg-orange-500" : "bg-green-600";
  const text = days < 30 ? "font-semibold text-rose-700" : days < 60 ? "font-semibold text-amber-800" : "text-slate-700";
  if (days < 0) return { label: `${Math.abs(days)} days overdue`, className, text };
  if (days === 0) return { label: "Renews today", className, text };
  return { label: `${days} days left`, className, text };
}

export function formatMoney(value: number | null): string | null {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(value);
}

type FormKey =
  | "client_reference"
  | "client_name"
  | "industry"
  | "revenue_band"
  | "employee_count"
  | "geographies"
  | "coverage_requirements"
  | "contact_email"
  | "contact_phone"
  | "main_address"
  | "postcode"
  | "date_established"
  | "organisation_type"
  | "website"
  | "total_revenue"
  | "wage_roll"
  | "buildings_property_sum"
  | "machinery_value"
  | "renewal_date"
  | "notes"
  | "current_broker"
  | "current_premium_total"
  | "claims_free"
  | "recent_claims_details"
  | "sells_in_us";

/** The form's working copy: every field as text, so inputs stay controlled. */
export type ClientForm = Record<FormKey, string>;

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "yes" : "no";
  return String(value);
}

export function formFromDetails(details: Partial<ClientDetails> = {}): ClientForm {
  const keys: FormKey[] = [
    "client_reference",
    "client_name",
    "industry",
    "revenue_band",
    "employee_count",
    "geographies",
    "coverage_requirements",
    "contact_email",
    "contact_phone",
    "main_address",
    "postcode",
    "date_established",
    "organisation_type",
    "website",
    "total_revenue",
    "wage_roll",
    "buildings_property_sum",
    "machinery_value",
    "renewal_date",
    "notes",
    "current_broker",
    "current_premium_total",
    "claims_free",
    "recent_claims_details",
    "sells_in_us",
  ];
  return Object.fromEntries(keys.map((k) => [k, toText(details[k])])) as ClientForm;
}

const text = (v: string) => v.trim() || null;
function number(v: string): number | null {
  const cleaned = v.replace(/[£,\s]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
const list = (v: string) =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const yesNo = (v: string) => (v === "yes" ? true : v === "no" ? false : null);

export function detailsFromForm(form: ClientForm): ClientDetails {
  return {
    client_reference: text(form.client_reference),
    client_name: form.client_name.trim(),
    industry: text(form.industry),
    revenue_band: text(form.revenue_band),
    employee_count: number(form.employee_count),
    geographies: list(form.geographies),
    coverage_requirements: list(form.coverage_requirements),
    contact_email: text(form.contact_email),
    contact_phone: text(form.contact_phone),
    main_address: text(form.main_address),
    postcode: text(form.postcode),
    date_established: text(form.date_established),
    organisation_type: text(form.organisation_type),
    website: text(form.website),
    total_revenue: number(form.total_revenue),
    wage_roll: number(form.wage_roll),
    buildings_property_sum: number(form.buildings_property_sum),
    machinery_value: number(form.machinery_value),
    renewal_date: text(form.renewal_date),
    notes: text(form.notes),
    current_broker: text(form.current_broker),
    current_premium_total: number(form.current_premium_total),
    claims_free: yesNo(form.claims_free),
    recent_claims_details: text(form.recent_claims_details),
    sells_in_us: yesNo(form.sells_in_us),
  };
}
