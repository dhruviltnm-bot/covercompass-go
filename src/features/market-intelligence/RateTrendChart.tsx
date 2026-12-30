import { useState } from "react";
import type { MarketInsightDetail } from "@/api/types";
import { Button } from "@/components/Button";
import { DataTable } from "@/components/Content";
import { signed } from "@/features/market-intelligence/marketInsightModel";

type Point = MarketInsightDetail["trend"][number];

const H = 200;
const PAD = 28;
const quarter = (p: Point) =>
  new Date(p.to).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

/**
 * Rate change for each three months (2026-11-25): columns above or below zero, one colour (position
 * shows the direction), hover or focus for the detail, and a table view. Same mark rules as
 * `dashboard/analytics/charts.tsx`, which only draws counts.
 */
export function RateTrendChart({ trend, label }: { trend: Point[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const values = trend.map((p) => p.rate_change ?? 0);
  // Whole percents, with zero always on the chart and no empty side.
  const bottom = Math.floor(Math.min(0, ...values));
  const top = Math.ceil(Math.max(0, ...values)) || (bottom === 0 ? 1 : 0);
  const ticks = [...new Set([top, 0, bottom])];
  const y = (v: number) => PAD + ((top - v) / (top - bottom)) * (H - 2 * PAD);
  const zero = y(0);
  const last = trend.length - 1;
  const slot = 100 / trend.length;

  return (
    <div className="flex flex-col gap-2">
      {asTable ? (
        <DataTable<Point>
          caption={label}
          rows={trend}
          rowKey={(p) => p.to}
          columns={[
            { key: "to", header: "Three months to", cell: quarter },
            { key: "rate", header: "Rate change", numeric: true, align: "end", cell: (p) => (p.rate_change === null ? "Too few quotes" : signed(p.rate_change)) },
            { key: "quotes", header: "Quotes", numeric: true, align: "end", cell: (p) => p.quotes },
          ]}
        />
      ) : (
        <div role="group" aria-label={label} className="relative" onMouseLeave={() => setActive(null)}>
          <div className="relative" style={{ height: H }}>
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0" style={{ top: y(t) }}>
                <span className="absolute -translate-y-1/2 text-[11px] tabular-nums text-label-secondary">{t === 0 ? "0%" : signed(t).replace(".0", "")}</span>
                <span className={`absolute left-12 right-0 border-t ${t === 0 ? "border-control-border" : "border-separator"}`} />
              </div>
            ))}
            <div className="absolute inset-y-0 left-12 right-0">
              {trend.map((p, i) => {
                const v = p.rate_change;
                const from = v === null ? zero : Math.min(zero, y(v));
                const height = v === null ? 0 : Math.max(2, Math.abs(y(v) - zero));
                return (
                  <button
                    key={p.to}
                    type="button"
                    aria-label={`Three months to ${quarter(p)}: ${v === null ? "too few quotes" : signed(v)}, ${p.quotes} quotes`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    className="absolute inset-y-0 cursor-default outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    style={{ left: `${i * slot}%`, width: `${slot}%` }}
                  >
                    {v !== null && (
                      <span
                        className={`absolute left-1/2 w-6 -translate-x-1/2 ${v < 0 ? "rounded-b" : "rounded-t"} ${active !== null && active !== i ? "opacity-50" : ""}`}
                        style={{ top: from, height, background: "var(--chart-brand)" }}
                      />
                    )}
                    {v === null ? (
                      <span className="absolute inset-x-0 text-center text-[11px] text-label-secondary" style={{ top: zero - 18 }}>
                        Too few
                      </span>
                    ) : (
                      (i === last || i === active) && (
                        <span
                          className="absolute left-1/2 -translate-x-1/2 bg-bg-elevated px-1 text-footnote font-semibold tabular-nums text-label"
                          style={{ top: v < 0 ? y(v) + 4 : y(v) - 20 }}
                        >
                          {signed(v)}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="relative ml-12 flex">
            {trend.map((p, i) => (
              <span key={p.to} className="flex-1 text-center text-[11px] text-label-secondary">
                {quarter(p)}
                {active === i && <span className="block">{p.quotes} quotes</span>}
              </span>
            ))}
          </div>
        </div>
      )}
      <div>
        <Button size="sm" variant="plain" onClick={() => setAsTable((v) => !v)}>
          {asTable ? "Show as a chart" : "Show as a table"}
        </Button>
      </div>
    </div>
  );
}
