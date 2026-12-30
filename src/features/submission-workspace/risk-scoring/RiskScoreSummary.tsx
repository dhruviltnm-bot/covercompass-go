import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { RiskScoreRecord, ScoreBand } from "@/api/types";
import { Button } from "@/components/Button";
import { cx } from "@/lib/utils";
import { bandMin } from "@/lib/templateScoring";
import { bandColours } from "@/features/submission-workspace/risk-scoring/riskQuestionModel";

/**
 * The Risk Scoring step's summary (2026-11-19), laid out like the live platform's: a ring gauge and
 * the large total with the band as a pill on the left, the template's score thresholds on the right,
 * then a footer with "View score breakdown" (points by section) and the caller's action. Every
 * figure is the template scoring's own (`record.result`). Penalty points: 0 is best.
 */
export function RiskScoreSummary({ record, action }: { record: RiskScoreRecord; action?: ReactNode }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const result = record.result;
  if (!result) return <p className="px-5 py-4 text-body text-label-secondary">Not scored yet.</p>;
  const band = result.band;
  const colours = bandColours(band?.tone);
  const bands = record.score_bands;
  const sections = result.sections.filter((s) => s.max_points > 0);

  return (
    <div>
      <div className="grid gap-6 px-5 py-6 md:px-6 md:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,27rem)] lg:items-center">
        <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreGauge value={result.total} max={result.max_total} tone={band?.tone} />
          <div className="min-w-0 space-y-2">
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">Total risk score</p>
            <p className="flex items-baseline gap-2">
              <span className="text-[3rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-label">{result.total}</span>
              <span className="text-title-3 font-semibold text-label-tertiary">/ {result.max_total}</span>
            </p>
            <span
              className={cx(
                "inline-flex items-center gap-2 rounded-control border px-3 py-1 text-callout font-semibold",
                colours.box,
                colours.text,
              )}
            >
              <span aria-hidden className={cx("size-2 rounded-full", colours.fill)} />
              {band?.label ?? "No band"}
            </span>
            {band?.action && <p className="max-w-md text-footnote text-label-secondary">{band.action}</p>}
          </div>
        </div>

        {bands.length > 0 && <Thresholds bands={bands} current={band} />}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator px-5 py-3 md:px-6">
        {sections.length > 0 ? (
          <Button
            variant="plain"
            size="sm"
            aria-expanded={showBreakdown}
            aria-controls="risk-score-breakdown"
            onClick={() => setShowBreakdown((open) => !open)}
            className="-ml-2 font-semibold text-accent-text"
          >
            <ChevronDown aria-hidden className={cx("transition-transform", showBreakdown && "rotate-180")} />
            {showBreakdown ? "Hide score breakdown" : "View score breakdown"}
          </Button>
        ) : (
          <span />
        )}
        {action}
      </div>

      {showBreakdown && sections.length > 0 && (
        <div className="border-t border-separator px-5 py-4 md:px-6">
          <div id="risk-score-breakdown" className="overflow-x-auto rounded-card border border-separator">
            <table className="w-full min-w-[22rem] text-body">
              <thead className="border-b border-separator text-footnote text-label-secondary">
                <tr>
                  <th scope="col" className="px-4 py-2 text-left font-semibold">
                    Section
                  </th>
                  <th scope="col" className="hidden px-4 py-2 sm:table-cell">
                    <span className="sr-only">Share of section maximum</span>
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Score
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Out of
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator">
                {sections.map((s) => (
                  <tr key={s.key}>
                    <td className="px-4 py-2 font-medium text-label">{s.label}</td>
                    <td className="hidden w-2/5 px-4 py-2 sm:table-cell" aria-hidden>
                      <div className="h-1.5 overflow-hidden rounded-full bg-fill">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${Math.min(100, (s.points / s.max_points) * 100)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums text-label">{s.points}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-label-secondary">{s.max_points}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-separator">
                <tr>
                  <td className="px-4 py-2.5 font-bold text-label">Total</td>
                  <td className="hidden sm:table-cell" />
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums text-label">{result.total}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-label-secondary">{result.max_total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/** The template's bands, lowest first, with the current one picked out. */
function Thresholds({ bands, current }: { bands: ScoreBand[]; current: ScoreBand | null }) {
  return (
    <div className="rounded-card border border-separator bg-bg-elevated p-3 shadow-card">
      <p className="px-1.5 pb-2 text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">Score thresholds</p>
      <ul aria-label="Score thresholds" className="flex flex-col gap-1">
        {bands.map((b, i) => {
          const isCurrent = b.key === current?.key;
          const c = bandColours(b.tone);
          const min = bandMin(bands, i);
          return (
            <li
              key={b.key}
              aria-current={isCurrent ? "true" : undefined}
              title={b.action || undefined}
              className={cx(
                "flex items-center justify-between gap-3 rounded-control border-2 px-3 py-2.5 text-footnote",
                isCurrent ? cx("font-semibold", c.tint, c.edge) : "border-transparent",
              )}
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className={cx("shrink-0 rounded-full", c.fill, isCurrent ? cx("size-3 ring-4", c.halo) : "size-2.5")}
                />
                <span className={cx("font-mono tabular-nums", isCurrent ? "text-label" : "text-label-secondary")}>
                  {b.max === null ? `Score ${min}+` : `Score ${min}–${b.max}`}
                </span>
              </span>
              <span
                className={cx(
                  "rounded-[6px] px-2 py-0.5 text-right",
                  c.text,
                  isCurrent ? c.strong : cx(c.tint, "ring-1 ring-inset", c.halo),
                )}
              >
                {b.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A ring filled to the score's share of the maximum, in the band's colour. A fuller ring is worse. */
function ScoreGauge({ value, max, tone }: { value: number; max: number; tone: ScoreBand["tone"] | undefined }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const c = bandColours(tone);
  return (
    <div className="relative flex size-32 shrink-0 items-center justify-center">
      <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className={c.track} />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
          className={cx("transition-[stroke-dashoffset] duration-1000 ease-out", c.stroke)}
        />
      </svg>
      {/* The share of the maximum (2026-11-24): the total itself is printed large beside the ring,
          so repeating it here said the same thing twice. */}
      <p className="absolute flex flex-col items-center text-center">
        <span className="text-title-3 font-bold leading-none tabular-nums text-label">{Math.round(share * 100)}%</span>
        <span className="mt-1 text-caption font-medium text-label-tertiary">of the maximum</span>
      </p>
    </div>
  );
}
