import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  MinusCircle,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { SegmentedControl } from "@/components/Choice";
import type { ComparisonInsurer, ComparisonRow, FindingSeverity } from "@/api/types";
import { cn } from "@/lib/cn";
import {
  SEVERITY_LABEL,
  SEVERITY_ORDER,
  STAGES,
  differingInsurers,
  severityEdge,
  severityPill,
} from "@/features/quote-comparison/placementModel";

type View = "differences" | "all";

const AREA_ICON = {
  high: { icon: XCircle, className: "text-rose-600", label: "Must resolve" },
  medium: { icon: AlertTriangle, className: "text-amber-600", label: "Check" },
  clear: { icon: CheckCircle2, className: "text-emerald-600", label: "Matches" },
  missing: { icon: MinusCircle, className: "text-slate-400", label: "Not in the quotes" },
} as const;

/**
 * A stage side by side (2026-11-23, "still not easy to find the differences between the quotes"):
 * one column per insurer, one row per line, so every insurer's position is visible without opening
 * anything. The insurer that stands out on a line is highlighted (red to resolve, amber to check, with
 * an icon so colour isn't the only signal). "Differences" shows the lines that matter, worst first;
 * "All lines" every line in the stage. Area chips narrow it down; on Stage 1 they are the Error
 * Checker's checks (`checkAreas`), including any the quotes don't cover. `focusInsurer` (picked on the
 * insurer cards) keeps only the lines where that insurer differs.
 */
export function ComparisonGrid({
  rows,
  insurers,
  checkAreas,
  focusInsurer,
  onClearFocus,
}: {
  rows: ComparisonRow[];
  insurers: ComparisonInsurer[];
  checkAreas?: { area: string; label: string }[];
  focusInsurer: string | null;
  onClearFocus: () => void;
}) {
  const important = rows.filter((r) => r.severity === "high" || r.severity === "medium");
  const [view, setView] = useState<View>(important.length ? "differences" : "all");
  const [area, setArea] = useState<string | null>(null);
  const differing = useMemo(
    () => new Map(rows.map((r) => [r.id, differingInsurers(r, insurers)])),
    [rows, insurers],
  );
  const focused = insurers.find((i) => i.id === focusInsurer) ?? null;

  const base = (view === "differences" ? important : rows).filter(
    (r) => !focused || differing.get(r.id)?.has(focused.id),
  );
  const visible = (area ? base.filter((r) => r.area === area) : base)
    .slice()
    .sort((a, b) =>
      view === "differences"
        ? SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
        : 0,
    );

  // Chips: the Error Checker's areas on Stage 1, otherwise each area in the stage, in order.
  const areaNames = checkAreas
    ? checkAreas.map((c) => c.area)
    : [...new Set(rows.map((r) => r.area))];
  const chips = areaNames.map((name) => {
    const inArea = rows.filter((r) => r.area === name);
    const high = inArea.filter((r) => r.severity === "high").length;
    const medium = inArea.filter((r) => r.severity === "medium").length;
    const state = !inArea.length ? "missing" : high ? "high" : medium ? "medium" : "clear";
    const label = checkAreas?.find((c) => c.area === name)?.label ?? name;
    return {
      name,
      label,
      state,
      count: base.filter((r) => r.area === name).length,
      total: inArea.length,
    } as const;
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<View>
          label="Lines to show"
          value={view}
          onValueChange={(v) => {
            setView(v);
            setArea(null);
          }}
          options={[
            { value: "differences", label: `Differences (${important.length})` },
            { value: "all", label: `All lines (${rows.length})` },
          ]}
        />
        {focused && (
          <button
            type="button"
            onClick={onClearFocus}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            Only where {focused.name} differs{" "}
            <X className="size-3.5" aria-label="Show every insurer" />
          </button>
        )}
      </div>

      {chips.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by area">
          <AreaChip active={area === null} onClick={() => setArea(null)}>
            All areas
          </AreaChip>
          {chips.map((chip) => {
            const meta = AREA_ICON[chip.state];
            const Icon = meta.icon;
            return (
              <AreaChip
                key={chip.name}
                active={area === chip.name}
                disabled={chip.state === "missing"}
                title={
                  chip.state === "missing"
                    ? `${chip.label}: not shown on the quotes. Check it with the insurers.`
                    : `${chip.label}: ${meta.label.toLowerCase()}`
                }
                onClick={() => setArea(area === chip.name ? null : chip.name)}
              >
                <Icon
                  className={cn("size-3.5", area === chip.name ? "text-white" : meta.className)}
                  aria-label={meta.label}
                />
                {chip.name}
                {chip.state !== "missing" && chip.count > 0 && (
                  <span
                    className={cn(
                      "font-mono text-[11px]",
                      area === chip.name ? "text-white/80" : "text-slate-500",
                    )}
                  >
                    {chip.count}
                  </span>
                )}
              </AreaChip>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {focused
            ? `${focused.name} matches the others on every ${view === "differences" ? "important " : ""}line here.`
            : view === "differences"
              ? "No important differences here. Choose All lines to see every line."
              : "Nothing to show here."}
        </p>
      ) : (
        <>
          {/* Phones: one card per line, each insurer's position listed under it. */}
          <ul className="flex flex-col gap-3 md:hidden">
            {visible.map((row) => {
              const odd = differing.get(row.id) ?? new Set<string>();
              return (
                <li key={row.id} className="rounded-lg border border-slate-200 bg-white">
                  <div className="px-4 py-3">
                    <RowHeading row={row} showArea={!area} />
                  </div>
                  <dl className="divide-y divide-slate-100 border-t border-slate-200">
                    {insurers.map((insurer) => (
                      <div
                        key={insurer.id}
                        className={cn(
                          "grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-4 py-2",
                          cellTone(odd.has(insurer.id), row.severity),
                        )}
                      >
                        <dt className="text-xs font-semibold text-slate-600">{insurer.name}</dt>
                        <dd className="text-sm">
                          <CellValue
                            value={row.values[insurer.id]}
                            stands={odd.has(insurer.id)}
                            severity={row.severity}
                          />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 w-[36%] bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    What’s compared
                  </th>
                  {insurers.map((insurer) => (
                    <th
                      key={insurer.id}
                      scope="col"
                      className={cn(
                        "border-l border-slate-200 px-4 py-2.5 align-bottom",
                        insurer.id === focusInsurer && "bg-sky-50",
                      )}
                    >
                      <span className="block text-sm font-semibold text-slate-900">
                        {insurer.name}
                        {insurer.is_expiring && (
                          <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                            Expiring
                          </span>
                        )}
                      </span>
                      <span className="block font-mono text-xs font-normal text-slate-600">
                        {insurer.premium ?? "No premium"}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visible.map((row) => {
                  const odd = differing.get(row.id) ?? new Set<string>();
                  return (
                    <tr key={row.id} className="align-top">
                      <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-3 font-normal">
                        <RowHeading row={row} showArea={!area} />
                      </th>
                      {insurers.map((insurer) => (
                        <td
                          key={insurer.id}
                          className={cn(
                            "border-l border-slate-200 px-4 py-3 text-sm",
                            cellTone(odd.has(insurer.id), row.severity),
                          )}
                        >
                          <CellValue
                            value={row.values[insurer.id]}
                            stands={odd.has(insurer.id)}
                            severity={row.severity}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/** The line itself: how much it matters, the item, the finding, any suggestion and its area. */
function RowHeading({ row, showArea }: { row: ComparisonRow; showArea: boolean }) {
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {row.severity !== "ok" && (
          <span className={severityPill(row.severity)}>{SEVERITY_LABEL[row.severity]}</span>
        )}
        <span className="text-sm font-semibold text-slate-900">{row.item}</span>
        {row.key_area && (
          <Star className="size-3.5 shrink-0 text-accent-text" aria-label="Key area" />
        )}
      </span>
      <span className="mt-1 block text-xs text-slate-600">{row.finding}</span>
      {row.suggestion && (
        <span className="mt-1.5 flex items-start gap-1.5 text-xs text-sky-900">
          <Lightbulb className="mt-px size-3.5 shrink-0 text-accent-text" aria-hidden />
          {row.suggestion}
        </span>
      )}
      {showArea && (
        <span className="mt-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {row.area}
        </span>
      )}
    </>
  );
}

/** The background of an insurer's cell: tinted when that insurer is the one that stands out. */
function cellTone(stands: boolean, severity: FindingSeverity): string {
  if (!stands) return "text-slate-800";
  return severity === "high"
    ? "bg-rose-50 text-rose-900"
    : severity === "medium"
      ? "bg-amber-50 text-amber-950"
      : "bg-slate-50";
}

/** One insurer's position; marked with an icon when it's the one that differs. */
function CellValue({
  value = "Not stated",
  stands,
  severity,
}: {
  value?: string;
  stands: boolean;
  severity: FindingSeverity;
}) {
  const missing = /^(not stated|not quoted|not found)/i.test(value);
  return (
    <span
      className={cn(
        "flex items-start gap-1.5",
        stands && "font-semibold",
        missing && !stands && "italic text-slate-500",
      )}
    >
      {stands && severity === "high" && (
        <XCircle
          className="mt-0.5 size-4 shrink-0 text-rose-600"
          aria-label="Differs: must resolve"
        />
      )}
      {stands && severity === "medium" && (
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-amber-600"
          aria-label="Differs: check"
        />
      )}
      {value}
    </span>
  );
}

function AreaChip({
  active,
  disabled,
  title,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
        disabled &&
          "cursor-default border-dashed text-slate-500 hover:border-slate-200 hover:bg-white",
      )}
    >
      {children}
    </button>
  );
}

/**
 * One difference worth the broker's attention (2026-11-11): what it's about, how much it matters,
 * the finding in plain words, each insurer's position side by side, and any prompt.
 */
export function FindingCard({
  row,
  insurers,
  showStage = false,
  onOpen,
}: {
  row: ComparisonRow;
  insurers: ComparisonInsurer[];
  showStage?: boolean;
  onOpen?: () => void;
}) {
  const stage = STAGES.find((s) => s.key === row.stage);
  return (
    <li
      className={cn(
        "rounded-lg border border-l-4 border-slate-200 bg-white p-4",
        severityEdge(row.severity),
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={severityPill(row.severity)}>{SEVERITY_LABEL[row.severity]}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {row.area}
        </span>
        {row.key_area && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-accent-text">
            <Star className="size-3" aria-hidden /> Key area
          </span>
        )}
        {showStage && stage && (
          <button
            type="button"
            onClick={onOpen}
            className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
          >
            Stage {stage.number}: {stage.short}
          </button>
        )}
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-900">{row.item}</p>
      <p className="mt-1 text-sm text-slate-700">{row.finding}</p>
      <dl
        className={cn("mt-3 grid gap-2", insurers.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2")}
      >
        {insurers.map((insurer) => (
          <div key={insurer.id} className="rounded-md bg-slate-50 px-3 py-2">
            <dt className="text-[11px] font-semibold text-slate-500">{insurer.name}</dt>
            <dd className="mt-0.5 text-xs text-slate-900">
              {row.values[insurer.id] ?? "Not stated"}
            </dd>
          </div>
        ))}
      </dl>
      {row.suggestion && (
        <p className="mt-3 flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-accent-text" aria-hidden />
          {row.suggestion}
        </p>
      )}
    </li>
  );
}
