import type { AttackSeverity } from "@/api/types";

/** Attack Intelligence's paths, labels and colours (2026-11-13). */
export const ATTACK_PATH = "/attack-intelligence";

export const SEVERITY_ORDER: AttackSeverity[] = ["critical", "high", "medium", "low"];

export const SEVERITY_META: Record<AttackSeverity, { label: string; className: string; edge: string }> = {
  critical: { label: "Critical", className: "border-rose-300 bg-rose-100 text-rose-800", edge: "border-l-rose-600" },
  high: { label: "High", className: "border-rose-200 bg-rose-50 text-rose-700", edge: "border-l-rose-400" },
  medium: { label: "Medium", className: "border-amber-200 bg-amber-50 text-amber-800", edge: "border-l-amber-400" },
  low: { label: "Low", className: "border-slate-200 bg-slate-50 text-slate-600", edge: "border-l-slate-300" },
};

/** Opportunity score colour: 80+ strong (green), 60+ worth pursuing (amber), below that weak. */
export function opportunityTone(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-amber-300";
  return "text-slate-300";
}

export function opportunityLabel(score: number): string {
  if (score >= 80) return "Strong opportunity";
  if (score >= 60) return "Worth pursuing";
  return "Limited opportunity";
}
