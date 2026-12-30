import { useMemo } from "react";
import type { RiskBand } from "@/api/types";
import type { StatusTone } from "@/components/StatusPill";
import { useTemplates } from "@/features/fact-finder-autofill/useFactFinders";
import { bandMin, maxPoints } from "@/lib/templateScoring";

/**
 * The placement desk's risk bands (2026-11-17): taken from the broker's default fact finder template
 * (Settings → Scoring), the same bands its Risk Scoring step scores against. Penalty points, 0 is best.
 */
export function useDeskRiskBands(): { bands: RiskBand[]; maxScore: number | undefined } {
  const templates = useTemplates().data?.items;
  return useMemo(() => {
    const template = templates?.find((t) => t.is_default) ?? templates?.[0];
    const scoreBands = template?.score_bands ?? [];
    const bands = scoreBands.map((b, i) => ({ key: b.key, label: b.label, min: bandMin(scoreBands, i), max: b.max, action: b.action }));
    const maxScore = template
      ? template.sections.reduce((t, s) => t + s.questions.reduce((q, x) => q + (x.scoring ? maxPoints(x.scoring) : 0), 0), 0)
      : undefined;
    return { bands, maxScore };
  }, [templates]);
}

/** A band's pill colour, from the Cover Compass band keys (low, medium, high). */
export function bandTone(bandKey: string | null | undefined): StatusTone {
  switch (bandKey) {
    case "low":
      return "success";
    case "medium":
      return "warning";
    case "high":
      return "danger";
    default:
      return "neutral";
  }
}
