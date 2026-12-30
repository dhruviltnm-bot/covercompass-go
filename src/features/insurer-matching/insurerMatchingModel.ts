import type { AppetiteDocumentType, MatchConfidence, RiskAppetite } from "@/api/types";

/** Insurer Matching's labels and colours (2026-11-13). */
export const INSURER_MATCHING_PATH = "/insurer-matching";

export const COVERAGE_CATEGORIES = [
  "Farm Combined",
  "Commercial Combined",
  "Commercial Motor",
  "Property",
  "Liability",
  "Professional Indemnity",
  "Cyber",
  "Other",
];

export const DOCUMENT_TYPE_OPTIONS: { value: AppetiteDocumentType; label: string }[] = [
  { value: "appetite_guide", label: "Appetite guide" },
  { value: "product_brochure", label: "Product brochure" },
  { value: "terms_conditions", label: "Terms & conditions" },
];

export function documentTypeLabel(type: AppetiteDocumentType): string {
  return DOCUMENT_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;
}

export const RISK_APPETITE_META: Record<RiskAppetite, { label: string; className: string }> = {
  conservative: { label: "Conservative appetite", className: "border-slate-200 bg-slate-50 text-slate-700" },
  moderate: { label: "Moderate appetite", className: "border-sky-200 bg-sky-50 text-sky-800" },
  aggressive: { label: "Broad appetite", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
};

export const CONFIDENCE_META: Record<MatchConfidence, { label: string; className: string }> = {
  high: { label: "High confidence", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  medium: { label: "Medium confidence", className: "border-amber-200 bg-amber-50 text-amber-800" },
  low: { label: "Low confidence", className: "border-rose-200 bg-rose-50 text-rose-700" },
};

/** Score colour: 80+ green, 60+ amber, below that red, as in the original Cover Compass. */
export function scoreTone(score: number): { text: string; bar: string } {
  if (score >= 80) return { text: "text-emerald-700", bar: "bg-emerald-500" };
  if (score >= 60) return { text: "text-amber-700", bar: "bg-amber-500" };
  return { text: "text-rose-700", bar: "bg-rose-500" };
}

export function money(value: number | null): string | null {
  return value === null ? null : `£${value.toLocaleString("en-GB")}`;
}

export function premiumRange(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${money(min)} – ${money(max)}`;
  if (min !== null) return `From ${money(min)}`;
  if (max !== null) return `Up to ${money(max)}`;
  return "Not stated";
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** The shared white panel used across Cover Compass Go's pages. */
export const PANEL = "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]";
export const PILL = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";
