import type { AIProvider } from "@/api/types";

// `auto` (the classifier's own routing choice) is deliberately left out here — this picker is
// meant to be a direct, predictable Standard-vs-in-house choice, not a third "let the system
// decide" option on top of that. Default stays "bedrock"/Standard processing; "self_hosted"/
// In-house processing is opt-in (CLAUDE.md §7, 2026-08-31 entry: the self-hosted model was
// upgraded to Llama-3.1-8B-Instruct and confirmed by the project owner against a real submission
// to produce results comparable to Bedrock — the old ~67%/"occasionally empty" caveat from the
// smaller 1B model no longer applies; a fresh success-rate figure hasn't been formally
// re-measured, so don't reintroduce a specific percentage without one). Labels are deliberately
// non-technical (no "AI", "Bedrock", or "self-hosted") — client-facing UI, not an infra picker;
// see `humanizeStatus`'s `STATUS_LABEL_OVERRIDES` for the matching labels used wherever
// `ai_provider_used` is displayed elsewhere (the report header pill).
//
// Shared by `AnalyzeStep` (VRI analysis) and `RiskScoringStep` (risk scoring run, demo guide §6d)
// — for risk scoring, `auto` in practice always means self-hosted (broker presentations contain
// personal data), which is exactly why it's left out: picking it silently would fail whenever the
// GPU model is off.
/**
 * Hidden 2026-11-06 at the project owner's request: only Standard processing is used for now, and
 * the choice was confusing users. With this off, neither `AnalyzeStep` nor `RiskScoringStep`
 * renders the picker, and every run uses their default, "bedrock" (Standard processing). The
 * options and the In-house plumbing stay in place; set this back to true to bring the picker back.
 */
export const SHOW_PROCESSING_METHOD_PICKER = false;

export const PROCESSING_PROVIDER_OPTIONS: Array<{ value: AIProvider; label: string }> = [
  { value: "bedrock", label: "Standard processing" },
  { value: "self_hosted", label: "In-house processing" },
];
