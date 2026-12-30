/**
 * Dashboard chart colours (2026-11-04), as CSS variables from `tokens.css` so they're used inline in
 * SVG and in legend dots alike. Checked with the dataviz palette validator: the only flags are the
 * neutral `empty` slot (on purpose) and low contrast, which the legends' printed values relieve.
 */
export const CHART_COLOURS = {
  teal: "var(--spot-teal)",
  amber: "var(--chart-amber)",
  crimson: "var(--chart-crimson)",
  brand: "var(--chart-brand)",
  coral: "var(--spot-coral)",
  empty: "var(--chart-empty)",
  indigo: "var(--chart-indigo)",
  orchid: "var(--chart-orchid)",
  blue: "var(--chart-blue)",
  green: "var(--chart-green)",
} as const;

/**
 * Workflow stage colours (revised 2026-11-24): colour only where it means something. Every stage
 * still being worked is one blue; waiting on documents is amber, published green (done) and
 * declined coral, as in the status pills. Each bar also carries its name, so stages never rely on
 * colour alone.
 */
export const WORKFLOW_COLOURS: Record<string, string> = {
  upload: CHART_COLOURS.amber,
  risk_scoring: CHART_COLOURS.blue,
  generate_vri: CHART_COLOURS.blue,
  review: CHART_COLOURS.blue,
  with_underwriting: CHART_COLOURS.blue,
  ready_to_publish: CHART_COLOURS.blue,
  published: CHART_COLOURS.green,
  declined: CHART_COLOURS.coral,
};

/** Risk bands run good → bad as teal → amber → crimson. */
const BAND_COLOURS: Record<string, string> = {
  // Cover Compass Go's score bands (Settings → Scoring).
  low: CHART_COLOURS.teal,
  medium: CHART_COLOURS.amber,
  high: CHART_COLOURS.crimson,
};

export function bandColour(key: string | null | undefined): string {
  return (key && BAND_COLOURS[key]) || CHART_COLOURS.empty;
}
