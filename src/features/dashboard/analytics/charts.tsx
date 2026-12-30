import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";
import { bandColour, CHART_COLOURS } from "@/features/dashboard/analytics/bandColours";

/*
 * Small hand-drawn charts for the dashboard (2026-11-04), in plain SVG/HTML on the design tokens so
 * they match the rest of the UI without a chart library. Mark specs follow the dataviz guidance:
 * 2px lines, a 10% area wash, bars no thicker than 24px with a 4px rounded end and a square
 * baseline, 2px gaps between touching marks, hairline solid gridlines, text in text colours only,
 * and a hover tooltip on every chart. Every chart has a table view beside it on the page.
 */

/** Width of an element, kept current as it resizes, so SVG text and strokes never stretch. */
function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A clean axis top and its ticks (whole numbers, about four steps). */
function niceTicks(max: number): number[] {
  if (max <= 4) return [0, 1, 2, 3, 4].slice(0, Math.max(max, 1) + 1);
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough && Number.isInteger(s)) ??
    magnitude * 10;
  const ticks: number[] = [];
  for (let v = 0; v < max + step; v += step) ticks.push(v);
  return ticks;
}

/** A column with a 4px rounded top and a square base. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-control border border-separator bg-bg-elevated px-2.5 py-1.5 text-footnote text-label shadow-float"
      style={{ left: x, top: y - 8 }}
    >
      {children}
    </div>
  );
}

const PAD = { top: 16, right: 40, bottom: 28, left: 32 };

/** One series over time: a 2px line over a 10% wash, the latest value labelled at its end. */
export function VolumeChart({
  points,
  label,
  height = 240,
}: {
  points: { label: string; value: number }[];
  /** Accessible name, e.g. "Submissions received per week". */
  label: string;
  height?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const ticks = niceTicks(Math.max(...points.map((p) => p.value), 0));
  const yMax = ticks[ticks.length - 1] || 1;
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const x = (i: number) => PAD.left + (points.length > 1 ? i * step : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join("");
  const area = points.length ? `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : "";
  // Show at most ~6 x labels so they never collide.
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const last = points.length - 1;

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--separator)"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-label-secondary tabular text-[11px]"
              >
                {t}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % labelEvery === 0 || i === last ? (
              <text
                key={i}
                x={x(i)}
                y={height - 8}
                textAnchor="middle"
                className="fill-label-secondary text-[11px]"
              >
                {p.label}
              </text>
            ) : null,
          )}
          <path d={area} fill="var(--chart-brand)" fillOpacity={0.1} />
          <path
            d={line}
            fill="none"
            stroke="var(--chart-brand)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {hover != null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.top}
              y2={y(0)}
              stroke="var(--control-border)"
              strokeWidth={1}
            />
          )}
          {points.length <= 16 &&
            points.map((p, i) =>
              i === last || i === hover ? null : (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(p.value)}
                  r={3}
                  fill="var(--chart-brand)"
                  stroke="var(--bg-elevated)"
                  strokeWidth={1.5}
                />
              ),
            )}
          {last >= 0 && (
            <>
              <circle
                cx={x(hover ?? last)}
                cy={y(points[hover ?? last].value)}
                r={4}
                fill="var(--chart-brand)"
                stroke="var(--bg-elevated)"
                strokeWidth={2}
              />
              {hover == null && (
                <text
                  x={x(last) + 8}
                  y={y(points[last].value)}
                  dy="0.32em"
                  className="fill-label tabular text-[12px] font-semibold"
                >
                  {points[last].value}
                </text>
              )}
            </>
          )}
          {points.map((_, i) => (
            <rect
              key={i}
              x={x(i) - (step || innerW) / 2}
              y={PAD.top}
              width={step || innerW}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </svg>
      )}
      {hover != null && (
        <Tooltip x={x(hover)} y={y(points[hover].value)}>
          <span className="text-label-secondary">{points[hover].label}</span>{" "}
          <span className="font-semibold tabular">{points[hover].value}</span>
        </Tooltip>
      )}
    </div>
  );
}

/**
 * Horizontal bars for counts by category, the count and share at each bar's tip. One hue by
 * default; pass a per-row `className` only when the colour carries meaning (risk bands, outcomes),
 * and then give the row a glyph via `leading` so it never reads by colour alone.
 */
export function BarList({
  rows,
  label,
  total,
}: {
  rows: {
    key?: string;
    label: string;
    value: number;
    className?: string;
    /** A CSS colour for this bar; wins over `className`. */
    colour?: string;
    leading?: ReactNode;
  }[];
  label: string;
  /** When given, each row also shows its share of this total. */
  total?: number;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const share = (value: number) => (total ? `${Math.round((value / total) * 100)}%` : null);
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((row) => (
        <li
          key={row.key ?? row.label}
          className="grid grid-cols-[minmax(7rem,10rem)_1fr] items-center gap-3"
          title={`${row.label}: ${row.value}${total ? ` (${share(row.value)})` : ""}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {row.leading}
            <span className="truncate text-subheadline text-label">{row.label}</span>
          </span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className={cx("h-5 rounded-r-[4px]", row.className ?? "bg-accent")}
              style={{
                backgroundColor: row.colour,
                width: row.value ? `calc(${(row.value / max) * 100}% - 5rem)` : 0,
                minWidth: row.value ? 4 : 0,
              }}
            />
            <span className="whitespace-nowrap text-subheadline font-semibold text-label tabular">
              {row.value}
              {total ? (
                <span className="ml-1.5 font-normal text-label-secondary">{share(row.value)}</span>
              ) : null}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface DonutPart {
  key: string;
  label: string;
  value: number;
  /** A CSS colour, normally from `CHART_COLOURS`. */
  colour: string;
  /** Optional muted note after the name, e.g. a score range. */
  note?: string;
}

/**
 * A donut with the total in the middle and a legend beside it (the project owner's chosen form for
 * part-to-whole cards, 2026-11-04). The legend prints every part's count and share, so it doubles as
 * the table view and nothing reads by colour alone. Slices are separated by 2px gaps; hovering a
 * slice or its legend row shows that part in the middle. With no data it draws the empty ring.
 */
export function DonutChart({
  parts,
  label,
  totalLabel = "Total",
  size = 168,
  thickness = 22,
}: {
  parts: DonutPart[];
  label: string;
  totalLabel?: string;
  size?: number;
  thickness?: number;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const shown = parts.filter((p) => p.value > 0);
  const gap = shown.length > 1 ? 2 : 0;
  const active = hover ? parts.find((p) => p.key === hover) : undefined;
  const share = (value: number) => (total ? Math.round((value / total) * 100) : 0);

  let offset = 0;
  const slices = shown.map((p) => {
    const length = (p.value / total) * circumference;
    const slice = { part: p, dash: Math.max(length - gap, 0.5), offset };
    offset += length;
    return slice;
  });

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          role="img"
          aria-label={`${label}: ${total} in total${shown.length ? ", " : ""}${shown
            .map((p) => `${p.label} ${p.value} (${share(p.value)}%)`)
            .join(", ")}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={CHART_COLOURS.empty}
            strokeOpacity={total ? 0 : 0.45}
            strokeWidth={thickness}
          />
          {slices.map(({ part, dash, offset: o }) => (
            <circle
              key={part.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={part.colour}
              strokeWidth={hover === part.key ? thickness + 4 : thickness}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-o}
              opacity={hover && hover !== part.key ? 0.45 : 1}
              className="cursor-default transition-[opacity,stroke-width] duration-150"
              onMouseEnter={() => setHover(part.key)}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[2rem] font-bold leading-none tracking-[-0.02em] text-label">
            {active ? active.value : total}
          </span>
          <span className="mt-1 max-w-[6.5rem] text-footnote leading-tight text-label-secondary">
            {active ? active.label : totalLabel}
          </span>
        </div>
      </div>

      <ul className="flex w-full min-w-0 flex-col gap-0.5">
        {parts.map((p) => (
          <li
            key={p.key}
            onMouseEnter={() => (p.value ? setHover(p.key) : undefined)}
            onMouseLeave={() => setHover(null)}
            className={cx(
              "flex items-center gap-2.5 rounded-control px-2 py-1.5",
              hover === p.key && "bg-fill/60",
            )}
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: p.colour }}
            />
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="truncate text-subheadline text-label">{p.label}</span>
              {p.note ? (
                <span className="shrink-0 text-footnote text-label-tertiary tabular">{p.note}</span>
              ) : null}
            </span>
            <span className="text-subheadline text-label-secondary tabular">{p.value}</span>
            <span className="w-11 text-right text-subheadline font-semibold text-label tabular">
              {share(p.value)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Score histogram: one column per 25-point bin, coloured by the band the bin starts in. */
export function ScoreHistogram({
  bins,
  label,
  height = 200,
}: {
  bins: { from: number; to: number; count: number; bandKey: string | null }[];
  label: string;
  height?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const ticks = niceTicks(Math.max(...bins.map((b) => b.count), 0));
  const yMax = ticks[ticks.length - 1] || 1;
  const pad = { ...PAD, right: 8 };
  const innerW = Math.max(width - pad.left - pad.right, 0);
  const innerH = height - pad.top - pad.bottom;
  const slot = bins.length ? innerW / bins.length : 0;
  const barW = Math.max(Math.min(24, slot - 2), 1);
  const y = (v: number) => pad.top + innerH - (v / yMax) * innerH;
  const labelEvery = Math.max(1, Math.ceil(bins.length / 6));

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--separator)"
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-label-secondary tabular text-[11px]"
              >
                {t}
              </text>
            </g>
          ))}
          {bins.map((bin, i) => {
            const cx0 = pad.left + i * slot + slot / 2;
            const h = y(0) - y(bin.count);
            return (
              <g key={bin.from} onMouseEnter={() => setHover(i)}>
                <rect
                  x={pad.left + i * slot}
                  y={pad.top}
                  width={slot}
                  height={innerH}
                  fill="transparent"
                />
                {bin.count > 0 && (
                  <path
                    d={columnPath(cx0 - barW / 2, y(bin.count), barW, h)}
                    fill={bandColour(bin.bandKey)}
                    opacity={hover == null || hover === i ? 1 : 0.55}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text
                    x={pad.left + i * slot}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-label-secondary tabular text-[11px]"
                  >
                    {bin.from}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {hover != null && bins[hover] && (
        <Tooltip x={pad.left + hover * slot + slot / 2} y={y(bins[hover].count)}>
          <span className="text-label-secondary">
            Score {bins[hover].from}–{bins[hover].to}
          </span>{" "}
          <span className="font-semibold tabular">{bins[hover].count}</span>
        </Tooltip>
      )}
    </div>
  );
}
