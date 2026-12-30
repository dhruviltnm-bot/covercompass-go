import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ClipboardList, FileText, Folder, Umbrella, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import type { CoverCheck, Placement } from "@/api/types";
import { COVER_PATH, bandColours, coverStatus } from "@/features/cover-adequacy/coverModel";
import { useCoverChecks } from "@/features/cover-adequacy/useCoverChecks";
import { usePlacements } from "@/features/quote-comparison/usePlacements";
import { useClients } from "@/features/clients/useClients";
import { useAreaAccess } from "@/auth/useAccess";
import { FindingCard } from "@/features/quote-comparison/Findings";
import { PlacementsTable } from "@/features/quote-comparison/PlacementsTable";
import {
  QUOTE_COMPARISON_PATH,
  STAGES,
  countBy,
  keyDifferences,
} from "@/features/quote-comparison/placementModel";

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
const DAY = 24 * 60 * 60 * 1000;

/**
 * `/dashboard` (2026-11-10), from the project owner's Cover Compass broker dashboard design: four
 * figure cards, the Comparative Placement Review for the placement most in need of attention, and
 * the Active Placements table, plus the latest cover checks. Every figure is counted from the data
 * shown; the header's date range sets the period for "Total submissions".
 */
export default function BrokerDashboardPage() {
  const [range, setRange] = useState<Range>(30);
  // Only what this person can view (2026-11-17): a broker without Quote Comparison or Cover Adequacy
  // doesn't see their figures, table or card.
  const showQuotes = useAreaAccess("quote_comparison").canView;
  const showCover = useAreaAccess("cover_adequacy").canView;
  const showClients = useAreaAccess("clients").canView;
  const placementsQuery = usePlacements(showQuotes);
  const coverChecksQuery = useCoverChecks(showCover);
  const clientsQuery = useClients();
  const navigate = useNavigate();

  const placements = useMemo(
    () => (showQuotes ? (placementsQuery.data?.items ?? []) : []),
    [placementsQuery.data, showQuotes],
  );
  const checks = useMemo(
    () => (showCover ? (coverChecksQuery.data?.items ?? []) : []),
    [coverChecksQuery.data, showCover],
  );

  const figures = useMemo(() => {
    const since = Date.now() - range * DAY;
    const clients = (clientsQuery.data?.items ?? []).filter((c) => c.status !== "lost_client");
    const activeQuotes = placements.filter((p) => p.stage !== "complete").length;
    const inRange =
      placements.filter((p) => new Date(p.updated_at).getTime() >= since).length +
      checks.filter((c) => new Date(c.created_at).getTime() >= since).length;
    const checksInProgress = checks.filter((c) => c.status !== "scored").length;
    const signedOff = placements.filter((p) => p.signed_off_at).length;
    return {
      clients: clients.length,
      activeQuotes,
      inRange,
      inProgress: activeQuotes + checksInProgress,
      signedOff,
    };
  }, [placements, checks, range, clientsQuery.data]);

  // The placement most in need of attention: still in progress, renewing soonest.
  const focus = [...placements]
    .filter((p) => p.stage !== "complete" && p.stage !== "reading")
    .sort((a, b) => a.renewal_date.localeCompare(b.renewal_date))[0];

  const rangeSwitcher = (
    <div
      role="group"
      aria-label="Period"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs"
    >
      {RANGES.map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={range === r}
          onClick={() => setRange(r)}
          className={cn(
            "rounded-md px-2.5 py-1",
            range === r
              ? "border border-slate-200/50 bg-white font-semibold text-slate-800 shadow-[0_1px_2px_0_rgba(15,23,42,0.06)]"
              : "font-medium text-slate-500 hover:text-slate-800",
          )}
        >
          Last {r} days
        </button>
      ))}
    </div>
  );

  const loading = placementsQuery.isLoading || coverChecksQuery.isLoading;
  const error = placementsQuery.error ?? coverChecksQuery.error;

  return (
    <AppShell title="Dashboard" toolbar={rangeSwitcher}>
      <div className="flex flex-col gap-6">
        <div className="xl:hidden">{rangeSwitcher}</div>
        {loading && <Spinner label="Loading your dashboard…" />}
        {error && (
          <Alert tone="danger">{getErrorMessage(error, "Could not load the dashboard.")}</Alert>
        )}
        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {showClients && (
                <MetricCard
                  label="My clients"
                  icon={Users}
                  value={figures.clients}
                  caption="Active commercial relationships"
                />
              )}
              {showQuotes && (
                <MetricCard
                  label="Active quotes"
                  icon={FileText}
                  value={figures.activeQuotes}
                  caption="Awaiting a placement decision"
                  dark
                />
              )}
              <MetricCard
                label="Total submissions"
                icon={Folder}
                value={figures.inRange}
                caption={`Placements and cover checks, last ${range} days`}
              />
              <MetricCard
                label="In progress"
                icon={ClipboardList}
                value={figures.inProgress}
                extra={
                  <span className="text-xs font-medium text-slate-500">
                    · {figures.signedOff} signed off
                  </span>
                }
                caption="Comparing slips & schedules"
              />
            </div>

            {focus && (
              <FocusComparison
                placement={focus}
                onOpen={() => navigate(`${QUOTE_COMPARISON_PATH}/${focus.id}`)}
              />
            )}

            {(showQuotes || showCover) && (
              <div
                className={cn(
                  "grid gap-6",
                  showQuotes && showCover && "2xl:grid-cols-[minmax(0,1fr)_22rem]",
                )}
              >
                {showQuotes && (
                  <PlacementsTable
                    placements={placements.slice(0, 5)}
                    trailing={
                      <Link
                        to="/submissions-quotes"
                        className="text-xs font-medium text-accent-text hover:underline"
                      >
                        {Math.min(5, placements.length)} of {placements.length} shown · View all
                      </Link>
                    }
                  />
                )}
                {showCover && <CoverChecksCard checks={checks} />}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function MetricCard({
  label,
  icon: Icon,
  value,
  caption,
  extra,
  dark = false,
}: {
  label: string;
  icon: typeof Users;
  value: number;
  caption: string;
  extra?: ReactNode;
  dark?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl p-5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]",
        // The highlighted figure (2026-11-23): an accent-tinted tile rather than a black one, so
        // every tile reads the same way and the caption stays legible.
        dark ? "border border-sky-200 bg-sky-50" : "border border-slate-200/90 bg-white",
      )}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "text-xs font-semibold uppercase tracking-wider",
            dark ? "text-sky-900" : "text-slate-500",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "flex size-8 items-center justify-center rounded-lg",
            dark
              ? "border border-sky-200 bg-white text-accent-text"
              : "border border-slate-100 bg-slate-50 text-slate-500",
          )}
        >
          <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </span>
      </div>
      <div className="mt-3">
        <div className="flex items-baseline gap-2">
          <span className={cn("text-2xl font-bold", dark ? "text-accent-text" : "text-slate-900")}>
            {value}
          </span>
          {extra}
        </div>
        <div className={cn("mt-0.5 text-xs", dark ? "text-sky-900" : "text-slate-500")}>{caption}</div>
      </div>
    </div>
  );
}

function CoverChecksCard({ checks }: { checks: CoverCheck[] }) {
  const latest = [...checks].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Latest cover checks</h2>
          <p className="mt-0.5 text-xs text-slate-500">Cover Adequacy Score out of 100</p>
        </div>
        <Umbrella className="size-[18px] text-slate-400" aria-hidden />
      </div>
      {latest.length === 0 ? (
        <p className="px-6 py-8 text-center text-xs text-slate-500">No cover checks yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {latest.map((c) => (
            <li key={c.id}>
              <Link
                to={`${COVER_PATH}/${c.id}`}
                className="flex items-center gap-3 px-6 py-3 transition-colors hover:bg-slate-50/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-slate-900">
                    {c.client_name}
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span
                      className={cn("size-1.5 rounded-full", c.result ? bandColours(c.result.band?.tone).fill : "bg-slate-400")}
                      aria-hidden
                    />
                    {c.result?.band?.label ?? coverStatus(c).label}
                  </span>
                </span>
                <span className="font-mono text-sm font-semibold text-slate-900">
                  {c.result?.total ?? "—"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        to={COVER_PATH}
        className="mt-auto flex items-center justify-between border-t border-slate-100 px-6 py-3 text-xs font-medium text-accent-text hover:bg-slate-50"
      >
        Open Cover Adequacy Checker <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </section>
  );
}

/** "Comparative Placement Review": the placement most in need of attention, its top differences first. */
function FocusComparison({ placement, onOpen }: { placement: Placement; onOpen: () => void }) {
  const top = keyDifferences(placement).slice(0, 4);
  const totals = countBy(placement);
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Comparative Placement Review</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {placement.client_name} · {placement.class_of_business} ·{" "}
            {placement.insurers.map((i) => i.name).join(" vs ")}
          </p>
        </div>
        <ol className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs">
          {STAGES.map((s) => {
            const checked = placement.stages_checked.includes(s.key);
            const current = placement.stage === s.key;
            return (
              <li
                key={s.key}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5",
                  current
                    ? "border border-slate-200/60 bg-white font-semibold text-slate-900"
                    : "font-medium text-slate-600",
                )}
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded-full font-mono text-[10px]",
                    checked
                      ? "bg-emerald-500 text-white"
                      : current
                        ? "bg-accent-fill text-white"
                        : "bg-slate-200 text-slate-700",
                  )}
                >
                  {checked ? "✓" : s.number}
                </span>
                {s.label}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">{totals.high}</strong> differences to resolve and{" "}
            <strong className="text-slate-900">{totals.medium}</strong> to check. The most important
            first:
          </p>
          {totals.high > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
              <span className="size-1.5 rounded-full bg-rose-500" aria-hidden />
              {totals.high} to resolve before presenting terms
            </span>
          )}
        </div>
        <ul className="grid gap-3 xl:grid-cols-2">
          {top.map((row) => (
            <FindingCard
              key={row.id}
              row={row}
              insurers={placement.insurers}
              showStage
              onOpen={onOpen}
            />
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap justify-end gap-2 text-xs">
          <button
            type="button"
            onClick={onOpen}
            className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-200"
          >
            Open comparison
          </button>
          <Link
            to={QUOTE_COMPARISON_PATH}
            className="inline-flex items-center gap-1 rounded-lg bg-accent-fill px-3 py-1.5 font-medium text-white shadow-sm transition-colors hover:bg-accent-fill-hover"
          >
            All comparisons <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
